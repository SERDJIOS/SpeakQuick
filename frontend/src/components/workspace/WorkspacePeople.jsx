import { useState } from 'react';
import { BookOpenCheck, FolderOpen, Pencil, Trash2, UserPlus, Users } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { apiRequest } from '../../services/api.js';
import { Avatar } from '../profile/Avatar.jsx';
import { AddStudentForm } from './HomeworkForms.jsx';
import { WorkspaceMaterials } from './WorkspaceTiles.jsx';

// Редактор группы: название и отметки учеников. group — существующая группа или null для новой.
function GroupEditor({ group, contacts, onSaved, onCancel }) {
  const { t } = useI18n();
  const [name, setName] = useState(group?.name ?? '');
  const [members, setMembers] = useState(() => new Set(group?.students ?? []));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const toggle = id => setMembers(current => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const save = async event => {
    event.preventDefault();
    if (!name.trim()) { setError(t('people.groupNameRequired')); return; }
    if (!members.size) { setError(t('people.membersRequired')); return; }
    setError('');
    setSaving(true);
    try {
      const body = { name: name.trim(), studentIds: [...members] };
      await apiRequest(group ? `/workspace/groups/${group.id}` : '/workspace/groups', { method: group ? 'PATCH' : 'POST', body });
      await onSaved();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSaving(false);
    }
  };
  return <form className="people-group-editor" onSubmit={save} noValidate>
    <label className="people-field">
      <span>{t('people.groupName')}</span>
      <input value={name} onChange={event => setName(event.target.value)} maxLength={80} placeholder={t('people.groupNamePlaceholder')} autoFocus />
    </label>
    <fieldset className="people-members">
      <legend>{t('people.pickMembers')}</legend>
      {contacts.map(contact => <label key={contact.id} className={members.has(contact.id) ? 'is-checked' : undefined}>
        <input type="checkbox" checked={members.has(contact.id)} onChange={() => toggle(contact.id)} />
        <Avatar person={contact} size={30} />
        <span><strong>{contact.name}</strong><small>{contact.email}</small></span>
      </label>)}
    </fieldset>
    {error && <p className="people-error" role="alert">{error}</p>}
    <div className="people-editor-actions">
      <button type="button" className="button secondary" onClick={onCancel}>{t('common.cancel')}</button>
      <button type="submit" className="button primary" disabled={saving}>{t(group ? 'people.saveGroup' : 'people.createGroup')}</button>
    </div>
  </form>;
}

// Две отдельные отправки: задание (с ответом и проверкой) и материал (файл, ссылка, запись — без ответа).
function SendActions({ target, name, disabled, onSend }) {
  const { t } = useI18n();
  return <span className="people-card-actions">
    <button type="button" className="people-action" disabled={disabled} onClick={() => onSend(target, 'homework')} aria-label={t('people.sendHomeworkTo', { name })}><BookOpenCheck size={16} aria-hidden="true" />{t('people.homework')}</button>
    <button type="button" className="people-action" disabled={disabled} onClick={() => onSend(target, 'material')} aria-label={t('people.sendMaterialTo', { name })}><FolderOpen size={16} aria-hidden="true" />{t('people.material')}</button>
  </span>;
}

// Раздел учителя «Ученики / Группы»: у ученика или группы — отправить задание или материал именно им.
export function TeacherPeople({ contacts, groups, materials = [], onSend, onChanged }) {
  const { t } = useI18n();
  const [addingStudent, setAddingStudent] = useState(false);
  // null — редактор закрыт, 'new' — новая группа, иначе id редактируемой группы.
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const byId = new Map(contacts.map(contact => [contact.id, contact]));

  const removeGroup = async group => {
    if (!window.confirm(t('people.deleteConfirm', { name: group.name }))) return;
    setError('');
    try {
      await apiRequest(`/workspace/groups/${group.id}`, { method: 'DELETE' });
      await onChanged();
    } catch (failure) { setError(failure.message); }
  };

  return <div className="workspace-people">
    <section className="people-section" aria-labelledby="people-students-title">
      <header className="people-section-heading">
        <h3 id="people-students-title">{t('people.students')} <small>{contacts.length}</small></h3>
        <button type="button" className="button secondary" onClick={() => setAddingStudent(value => !value)}><UserPlus size={17} />{t('workspace.addStudent')}</button>
      </header>
      {addingStudent && <AddStudentForm onSaved={async () => { await onChanged(); setAddingStudent(false); }} />}
      {contacts.length ? <ul className="people-list">
        {contacts.map(contact => <li key={contact.id}>
          <div className="people-card">
            <Avatar person={contact} size={44} />
            <span className="people-card-text"><strong>{contact.name}</strong><small>{contact.email}</small></span>
            <SendActions target={`student:${contact.id}`} name={contact.name} onSend={onSend} />
          </div>
        </li>)}
      </ul> : <p className="people-empty">{t('workspace.noPeople', { people: t('people.students').toLocaleLowerCase() })}</p>}
    </section>

    <section className="people-section" aria-labelledby="people-groups-title">
      <header className="people-section-heading">
        <h3 id="people-groups-title">{t('people.groups')} <small>{groups.length}</small></h3>
        <button type="button" className="button secondary" onClick={() => setEditing('new')} disabled={!contacts.length || editing === 'new'}><Users size={17} />{t('people.newGroup')}</button>
      </header>
      {editing === 'new' && <GroupEditor group={null} contacts={contacts} onCancel={() => setEditing(null)} onSaved={async () => { await onChanged(); setEditing(null); }} />}
      {error && <p className="people-error" role="alert">{error}</p>}
      {groups.length ? <ul className="people-list people-list--groups">
        {groups.map(group => <li key={group.id}>
          {editing === group.id
            ? <GroupEditor group={group} contacts={contacts} onCancel={() => setEditing(null)} onSaved={async () => { await onChanged(); setEditing(null); }} />
            : <div className="people-group">
              <div className="people-card">
                <span className="people-group-avatars" aria-hidden="true">
                  {group.students.slice(0, 4).map(id => <Avatar key={id} person={byId.get(id)} size={32} />)}
                </span>
                <span className="people-card-text">
                  <strong>{group.name}</strong>
                  <small>{group.students.map(id => byId.get(id)?.name).filter(Boolean).join(', ') || t('people.noMembers')}</small>
                </span>
                <SendActions target={`group:${group.id}`} name={group.name} disabled={!group.students.length} onSend={onSend} />
              </div>
              <div className="people-group-tools">
                <button type="button" className="workspace-icon" onClick={() => setEditing(group.id)} title={t('people.edit')} aria-label={t('people.editGroup', { name: group.name })}><Pencil size={16} /></button>
                <button type="button" className="workspace-icon danger" onClick={() => removeGroup(group)} title={t('people.delete')} aria-label={t('people.deleteGroup', { name: group.name })}><Trash2 size={16} /></button>
              </div>
            </div>}
        </li>)}
      </ul> : editing !== 'new' && <p className="people-empty">{t('people.noGroups')}</p>}
    </section>

    <section className="people-section" aria-labelledby="people-materials-title">
      <header className="people-section-heading">
        <h3 id="people-materials-title">{t('materials.sent')} <small>{materials.length}</small></h3>
      </header>
      <WorkspaceMaterials materials={materials} teacher onDelete={async item => { await apiRequest(`/workspace/materials/${item.id}`, { method: 'DELETE' }); await onChanged(); }} />
    </section>
  </div>;
}
