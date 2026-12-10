import { Plus } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { Avatar } from '../profile/Avatar.jsx';

// «Домашняя работа» у учителя начинается со списка учеников — в том же виде, что «Ученики / Группы».
// «История» открывает отдельный экран со всей работой с учеником, «Задание» — отправку нового задания ему.
// Строка с ответами на проверку отмечена зелёной полосой слева.
export function HomeworkStudents({ students, loading, canCreate, onOpen, onSend, onCreate }) {
  const { t } = useI18n();
  return <div className="hw workspace-people">
    <div className="hw-toolbar">
      <div className="hw-filters" role="group" aria-label={t('people.students')}>
        <button type="button" className="hw-filter" aria-pressed="true">{t('people.students')}<span>{students.length}</span></button>
      </div>
      <button type="button" className="button primary hw-create" onClick={onCreate} disabled={!canCreate}><Plus size={18} />{t('workspace.newAssignment')}</button>
    </div>
    {students.length ? <ul className="hw-list">
      {students.map(({ person, count, review, linked }) => <li key={person.id} className={`hw-card nt-card people-row ${review ? 'is-unread' : ''}`}>
        <Avatar person={person} size={44} />
        <div className="hw-card-main">
          <h3>{person.name}</h3>
          <p>
            <span>{t('workspace.tasks', { count })}</span>
            {review > 0 && <span className="hws-review">{t('homeworkStudents.toReview', { count: review })}</span>}
          </p>
        </div>
        <div className="nt-actions">
          <button type="button" className="hw-card-open" onClick={() => onOpen(person.id)} aria-label={t('history.openFor', { name: person.name })}>{t('history.title')}</button>
          {linked && <button type="button" className="hw-card-open is-quiet" onClick={() => onSend(person.id)} aria-label={t('people.sendHomeworkTo', { name: person.name })}>{t('people.homework')}</button>}
        </div>
      </li>)}
    </ul> : <p className="hw-empty">{loading ? t('common.loading') : t('workspace.noPeople', { people: t('people.students').toLocaleLowerCase() })}</p>}
  </div>;
}
