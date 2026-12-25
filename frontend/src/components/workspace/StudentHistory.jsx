import { BookOpenCheck, CheckCheck, ChevronRight, FolderOpen, Hourglass, Layers, Paperclip, Plus, Send } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { Avatar } from '../profile/Avatar.jsx';
import { FileRow } from './FileCard.jsx';
import { StudentLevel } from './StudentLevel.jsx';
import { WorkspaceTile } from './WorkspaceTiles.jsx';

// История работы учителя с одним учеником: сводка цифрами, все задания (домашние и классные)
// с ответами и оценками и отправленные материалы. Задание открывается целиком по нажатию.
// filter — 'all' или статус: карточки сводки работают как фильтр списка заданий.
export function StudentHistory({ person, level, onLevelSaved, homework, materials, statusLabels, workTypeLabels, gradeLabels, onOpen, onCreate, onError, filter = 'all', onFilter }) {
  const { language, t } = useI18n();
  const day = value => new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short' }).format(new Date(value));
  const count = predicate => homework.filter(predicate).length;
  // Те же плитки, что на главной кабинета: при наведении (на телефоне — при нажатии) открывается
  // светлая сторона, выбранная остаётся светлой. Крупно — число, подписью — статус.
  const stats = [
    ['all', Layers, t('history.total'), homework.length],
    ['assigned', Send, statusLabels.assigned, count(item => item.status === 'assigned')],
    ['submitted', Hourglass, statusLabels.submitted, count(item => item.status === 'submitted')],
    ['reviewed', CheckCheck, statusLabels.reviewed, count(item => item.status === 'reviewed')],
  ];
  const visible = filter === 'all' ? homework : homework.filter(item => item.status === filter);

  return <article className="workspace-detail hd sh">
    <header className="sh-head">
      <Avatar person={person} size={56} />
      <div className="sh-name">
        <h2 className="hd-title">{person?.name || t('common.accountUnavailable')}</h2>
        {person?.email && <p className="hd-meta">{person.email}</p>}
      </div>
      {onCreate && <div className="hd-actions sh-actions">
        <button type="button" className="hd-btn is-primary" onClick={() => onCreate('homework')}><Plus size={18} aria-hidden="true" />{t('workspace.newAssignment')}</button>
        <button type="button" className="hd-btn" onClick={() => onCreate('material')}><FolderOpen size={18} aria-hidden="true" />{t('people.material')}</button>
      </div>}
    </header>
    {/* Уровень ученика: его видит ученик в «Мой путь» внизу своего кабинета. */}
    {level && person?.id && <StudentLevel studentId={person.id} path={level} onSaved={onLevelSaved} onError={onError} />}

    {/* Сводка: всего заданий и сколько в каждом статусе. Нажатие на карточку оставляет в списке только эти задания. */}
    <nav className="workspace-portals workspace-tiles sh-stats" aria-label={t('history.summary')}>
      {stats.map(([status, icon, label, value], index) => <WorkspaceTile key={status} index={index + 1} icon={icon}
        title={String(value)} meta={label} active={filter === status}
        onOpen={() => onFilter?.(filter === status && status !== 'all' ? 'all' : status)} />)}
    </nav>

    <section className="hd-card">
      <h3 className="hd-card-title">{filter === 'all' ? t('history.assignments') : `${t('history.assignments')} · ${statusLabels[filter]}`}</h3>
      {visible.length ? <ul className="sh-list">
        {visible.map(item => <li key={item.id}>
          <button type="button" className="sh-item" onClick={() => onOpen(item.id)} aria-label={t('workspace.openHomework', { title: item.title })}>
            <span className={`sh-type is-${item.workType || 'homework'}`}>{workTypeLabels[item.workType] || workTypeLabels.homework}</span>
            <span className="sh-item-main">
              <strong>{item.title}</strong>
              <small>
                <span>{t('history.sent', { date: day(item.createdAt) })}</span>
                {item.submission && <span>{t('history.answered', { date: day(item.submission.submittedAt) })}{item.submission.attachment && <Paperclip size={12} aria-label={t('detail.attachFile')} />}</span>}
              </small>
            </span>
            <span className="sh-item-side">
              {item.status === 'reviewed' && item.submission?.grade
                ? <span className={`hd-grade is-${item.submission.grade}`}>{gradeLabels[item.submission.grade]}</span>
                : <span className={`hd-status is-${item.status}`}>{statusLabels[item.status]}</span>}
              <ChevronRight size={18} aria-hidden="true" />
            </span>
          </button>
        </li>)}
      </ul> : <p className="sh-empty"><BookOpenCheck size={20} aria-hidden="true" />{t(homework.length ? 'history.noneWithStatus' : 'history.noAssignments')}</p>}
    </section>

    {materials.length > 0 && <section className="hd-card">
      <h3 className="hd-card-title">{t('workspace.materials')}</h3>
      <ul className="sh-list">
        {materials.map(item => <li key={item.id} className="sh-material">
          <div className="sh-material-head"><strong>{item.title}</strong><small>{day(item.createdAt)}</small></div>
          {item.attachment && <FileRow file={item.attachment} path={`/workspace/materials/${item.id}/attachments/${item.attachment.id}`} onError={onError} />}
        </li>)}
      </ul>
    </section>}
  </article>;
}
