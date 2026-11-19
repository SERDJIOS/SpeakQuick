import { useState } from 'react';
import { Pencil, Trash2, UserPlus, Users } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { apiRequest } from '../../services/api.js';
import { Avatar } from '../profile/Avatar.jsx';
import { AddStudentForm } from './HomeworkForms.jsx';
import { WorkspaceMaterials, groupCopies } from './WorkspaceTiles.jsx';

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
  return <>
    <button type="button" className="hw-card-open" disabled={disabled} onClick={() => onSend(target, 'homework')} aria-label={t('people.sendHomeworkTo', { name })}>{t('people.homework')}</button>
    <button type="button" className="hw-card-open is-quiet" disabled={disabled} onClick={() => onSend(target, 'material')} aria-label={t('people.sendMaterialTo', { name })}>{t('people.material')}</button>
  </>;
}

// Раздел учителя «Ученики / Группы» в том же виде, что задания и уведомления:
// вкладки с числами, одно действие справа и карточки с кнопками «Задание» и «Материал».
export function TeacherPeople({ contacts, groups, materials = [], onSend, onChanged }) {
  const { t } = useI18n();
  const [tab, setTab] = useState('students');
  const [addingStudent, setAddingStudent] = useState(false);
  // null — редактор закрыт, 'new' — новая группа, иначе id редактируемой группы.
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const byId = new Map(contacts.map(contact => [contact.id, contact]));
  const tabs = [['students', t('people.students'), contacts.length], ['groups', t('people.groups'), groups.length], ['materials', t('workspace.materials'), groupCopies(materials).length]];

  const removeGroup = async group => {
    if (!window.confirm(t('people.deleteConfirm', { name: group.name }))) return;
    setError('');
    try {
      await apiRequest(`/workspace/groups/${group.id}`, { method: 'DELETE' });
      await onChanged();
    } catch (failure) { setError(failure.message); }
  };
  const editorDone = async () => { await onChanged(); setEditing(null); };

  return <div className="hw workspace-people">
    <div className="hw-toolbar">
      <div className="hw-filters" role="group" aria-label={t('workspace.studentsGroups')}>
        {tabs.map(([value, label, total]) => <button key={value} type="button" className="hw-filter" aria-pressed={tab === value} onClick={() => { setTab(value); setEditing(null); setAddingStudent(false); }}>
          {label}<span>{total}</span>
        </button>)}
      </div>
      {tab === 'students' && <button type="button" className="button primary hw-create" onClick={() => setAddingStudent(value => !value)} aria-expanded={addingStudent}><UserPlus size={18} />{t('workspace.addStudent')}</button>}
      {tab === 'groups' && <button type="button" className="button primary hw-create" onClick={() => setEditing('new')} disabled={!contacts.length || editing === 'new'}><Users size={18} />{t('people.newGroup')}</button>}
    </div>
    {error && <p className="people-error" role="alert">{error}</p>}

    {tab === 'students' && <>
      {addingStudent && <div className="people-panel"><AddStudentForm onSaved={async () => { await onChanged(); setAddingStudent(false); }} /></div>}
      {contacts.length ? <ul className="hw-list">
        {contacts.map(contact => <li key={contact.id} className="hw-card nt-card people-row">
          <Avatar person={contact} size={44} />
          <div className="hw-card-main">
            <h3>{contact.name}</h3>
            <p><span>{contact.email}</span></p>
          </div>
          <div className="nt-actions"><SendActions target={`student:${contact.id}`} name={contact.name} onSend={onSend} /></div>
        </li>)}
      </ul> : <p className="hw-empty">{t('workspace.noPeople', { people: t('people.students').toLocaleLowerCase() })}</p>}
    </>}

    {tab === 'groups' && <>
      {editing === 'new' && <div className="people-panel"><GroupEditor group={null} contacts={contacts} onCancel={() => setEditing(null)} onSaved={editorDone} /></div>}
      {groups.length ? <ul className="hw-list">
        {groups.map(group => editing === group.id
          ? <li key={group.id} className="people-panel"><GroupEditor group={group} contacts={contacts} onCancel={() => setEditing(null)} onSaved={editorDone} /></li>
          : <li key={group.id} className="hw-card nt-card people-row">
            <span className="people-group-avatars" aria-hidden="true">
              {group.students.slice(0, 3).map(id => <Avatar key={id} person={byId.get(id)} size={34} />)}
            </span>
            <div className="hw-card-main">
              <h3>{group.name}</h3>
              <p><span>{group.students.map(id => byId.get(id)?.name).filter(Boolean).join(', ') || t('people.noMembers')}</span></p>
            </div>
            <div className="nt-actions">
              <SendActions target={`group:${group.id}`} name={group.name} disabled={!group.students.length} onSend={onSend} />
              <button type="button" className="nt-delete is-edit" onClick={() => setEditing(group.id)} title={t('people.edit')} aria-label={t('people.editGroup', { name: group.name })}><Pencil size={16} /></button>
              <button type="button" className="nt-delete" onClick={() => removeGroup(group)} title={t('people.delete')} aria-label={t('people.deleteGroup', { name: group.name })}><Trash2 size={16} /></button>
            </div>
          </li>)}
      </ul> : editing !== 'new' && <p className="hw-empty">{t('people.noGroups')}</p>}
    </>}

    {tab === 'materials' && <WorkspaceMaterials materials={materials} teacher onDelete={async item => { await apiRequest(`/workspace/materials/${item.id}`, { method: 'DELETE' }); await onChanged(); }} />}
  </div>;
}
