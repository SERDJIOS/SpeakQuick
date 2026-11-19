import { useState } from 'react';
import { Paperclip, Plus } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { Avatar } from '../profile/Avatar.jsx';

const STATUSES = ['assigned', 'submitted', 'reviewed'];

// Список заданий карточками: на любом экране помещается по ширине, без горизонтальной прокрутки.
// Фильтр по статусу — кнопки с числом заданий, отдельная подпись «заданий в кабинете» не нужна.
export function HomeworkList({ items, loading, teacher, canCreate, statusLabels, workTypeLabels, formatDue, onOpen, onCreate }) {
  const { t } = useI18n();
  const [filter, setFilter] = useState('all');
  const count = status => items.filter(item => item.status === status).length;
  const visible = filter === 'all' ? items : items.filter(item => item.status === filter);
  const filters = [['all', t('workspace.all'), items.length], ...STATUSES.map(status => [status, statusLabels[status], count(status)])];

  return <div className="hw">
    <div className="hw-toolbar">
      <div className="hw-filters" role="group" aria-label={t('workspace.status')}>
        {filters.map(([value, label, total]) => <button key={value} type="button" className="hw-filter" aria-pressed={filter === value} onClick={() => setFilter(value)}>
          {label}<span>{total}</span>
        </button>)}
      </div>
      {teacher && <button type="button" className="button primary hw-create" onClick={onCreate} disabled={!canCreate}><Plus size={18} />{t('workspace.newAssignment')}</button>}
    </div>

    {visible.length ? <ul className="hw-list">
      {visible.map(item => {
        const person = teacher ? item.student : item.teacher;
        const attachments = [item.attachment, item.resourceUrl, item.zoomUrl].filter(Boolean).length;
        return <li key={item.id} className={`hw-card is-${item.status}`}>
          <div className="hw-card-main">
            <h3>{item.title}</h3>
            <p>
              <span>{workTypeLabels[item.workType] || workTypeLabels.homework}</span>
              <span>{formatDue(item.dueAt)}</span>
              {attachments > 0 && <span className="hw-card-files"><Paperclip size={13} aria-hidden="true" />{attachments}</span>}
            </p>
          </div>
          <span className="hw-card-person"><Avatar person={person} size={30} /><span>{person?.name || t('common.accountUnavailable')}</span></span>
          <span className={`homework-status ${item.status}`}>{statusLabels[item.status]}</span>
          <button type="button" className="hw-card-open" onClick={() => onOpen(item.id)} aria-label={t('workspace.openHomework', { title: item.title })}>{t('workspace.open')}</button>
        </li>;
      })}
    </ul> : <p className="hw-empty">{loading ? t('common.loading') : t('workspace.noHomework')}</p>}
  </div>;
}
