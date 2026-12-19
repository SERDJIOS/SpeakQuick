import { useState } from 'react';
import { BookOpenCheck, CalendarClock, CalendarPlus, CheckCheck, FolderOpen, MessageCircle, Trash2, Wallet } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';

// Группы для фильтра: записи (пробный урок и курсы), домашние задания, вопросы с сайта, материалы.
const CATEGORY = {
  trial_booked: 'bookings', trial_confirmed: 'bookings', course_booked: 'bookings', course_confirmed: 'bookings',
  assigned: 'homework', submitted: 'homework', reviewed: 'homework', homework_updated: 'homework',
  contact_message: 'questions',
  material_shared: 'materials',
  student_registered: 'bookings', student_linked: 'bookings',
  lesson_scheduled: 'lessons', lesson_cancelled: 'lessons', lesson_completed: 'lessons', lesson_updated: 'lessons', lesson_missed: 'lessons',
  package_added: 'payments', payment_confirmed: 'payments',
};
const ICONS = { bookings: CalendarPlus, lessons: CalendarClock, payments: Wallet, homework: BookOpenCheck, questions: MessageCircle, materials: FolderOpen };
// Для заданий и материалов текст собирается на языке сайта; остальные приходят уже переведёнными.
const LOCALIZED = ['assigned', 'submitted', 'reviewed', 'material_shared'];

// Уведомления в том же виде, что и список заданий: фильтры с числами и карточки с одной понятной кнопкой.
// fresh — уведомления, которые были новыми, когда раздел открыли: они уже прочитаны, но остаются выделенными.
export function NotificationList({ notifications, fresh = new Set(), loading, teacher, formatTime, onOpen, onRead, onReadAll, onDismiss, onDismissAll }) {
  const { t } = useI18n();
  const [filter, setFilter] = useState('all');
  const unread = notifications.filter(item => !item.readAt).length;
  const categories = ['bookings', 'lessons', 'payments', 'homework', 'questions', 'materials']
    .map(category => [category, notifications.filter(item => CATEGORY[item.type] === category).length])
    .filter(([, total]) => total > 0);
  const filters = [['all', t('workspace.all'), notifications.length], ['unread', t('notifications.unread'), unread],
    ...categories.map(([category, total]) => [category, t(`notifications.${category}`), total])];
  const visible = notifications.filter(item => filter === 'all' || (filter === 'unread' ? !item.readAt : CATEGORY[item.type] === filter));

  const text = item => {
    if (!LOCALIZED.includes(item.type) || !item.subject) return { title: item.title, message: item.message };
    return {
      title: t(`notifications.${item.type}`),
      message: t(`notifications.${item.type}Text`, { subject: item.subject, name: item.actorName || '' }),
    };
  };
  // Одна главная кнопка: открыть задание или материалы, ответить на вопрос, перейти к ученикам.
  const action = item => {
    if (item.homeworkId) return { label: t('workspace.open'), run: () => onOpen(item) };
    if (item.type === 'material_shared' && !teacher) return { label: t('workspace.open'), run: () => onOpen(item) };
    if (item.type === 'contact_message' && item.replyTo) return { label: t('notifications.reply'), href: `mailto:${item.replyTo}`, run: () => onRead(item) };
    if (teacher && ['trial_booked', 'course_booked', 'student_registered'].includes(item.type)) return { label: t('notifications.students'), run: () => onOpen(item) };
    if (!item.readAt) return { label: t('notifications.markRead'), run: () => onRead(item), quiet: true };
    return null;
  };
  const clearAll = () => { if (window.confirm(t('notifications.clearConfirm'))) onDismissAll(); };

  return <div className="hw">
    <div className="hw-toolbar">
      <div className="hw-filters" role="group" aria-label={t('workspace.notifications')}>
        {filters.map(([value, label, total]) => <button key={value} type="button" className="hw-filter" aria-pressed={filter === value} onClick={() => setFilter(value)}>
          {label}<span>{total}</span>
        </button>)}
      </div>
      {notifications.length > 0 && <div className="nt-bulk">
        {unread > 0 && <button type="button" className="nt-bulk-button" onClick={onReadAll}><CheckCheck size={17} aria-hidden="true" />{t('notifications.readAll')}</button>}
        <button type="button" className="nt-bulk-button danger" onClick={clearAll}><Trash2 size={16} aria-hidden="true" />{t('notifications.clearAll')}</button>
      </div>}
    </div>

    {visible.length ? <ul className="hw-list">
      {visible.map(item => {
        const category = CATEGORY[item.type] || 'homework';
        const Icon = ICONS[category];
        const { title, message } = text(item);
        const main = action(item);
        return <li key={item.id} className={`hw-card nt-card ${item.readAt && !fresh.has(item.id) ? 'is-read' : 'is-unread'}`}>
          <span className="nt-icon" aria-hidden="true"><Icon size={19} /></span>
          <div className="hw-card-main">
            <h3>{title}</h3>
            <p className="nt-message">{message}</p>
            <p>
              <time dateTime={item.createdAt}>{formatTime(item.createdAt)}</time>
              {item.emailStatus === 'failed' && <span className="nt-email-failed">{t('workspace.emailFailed')}</span>}
            </p>
          </div>
          <div className="nt-actions">
            {main && (main.href
              ? <a className="hw-card-open" href={main.href} onClick={main.run}>{main.label}</a>
              : <button type="button" className={`hw-card-open ${main.quiet ? 'is-quiet' : ''}`} onClick={main.run}>{main.label}</button>)}
            <button type="button" className="nt-delete" onClick={() => onDismiss(item)} title={t('notifications.delete')} aria-label={`${t('notifications.delete')}: ${title}`}><Trash2 size={17} /></button>
          </div>
        </li>;
      })}
    </ul> : <p className="hw-empty">{loading ? t('common.loading') : t('workspace.noNotifications')}</p>}
  </div>;
}
