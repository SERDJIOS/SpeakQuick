import { useCallback, useState } from 'react';
import { CalendarDays, Check, Clock3, Pencil, Plus, UserX, Video, X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { apiRequest } from '../../services/api.js';
import { CalendarCard, CalendarWindow } from './LessonCalendar.jsx';
import { LessonForm } from './LessonForm.jsx';
import { Avatar } from '../profile/Avatar.jsx';
import { useMediaQuery } from '../../hooks/useMediaQuery.js';

// Ширина, с которой уроки идут в две колонки (на телефоне и планшете — одна, во всю ширину как календарь).
const TWO_COLUMNS = '(min-width: 1101px)';
// Сколько ближайших уроков видно сразу; остальные открываются кнопкой.
const VISIBLE_LESSONS = 6;
// Шахматный порядок: в двух колонках тёмные карточки стоят по диагонали, в одной — через одну.
const isDarkSlot = (index, twoColumns) => (twoColumns ? (Math.floor(index / 2) + (index % 2)) % 2 === 0 : index % 2 === 0);

export function ScheduleOverview({ lessons = [], lessonsScheduled = 0, lessonsAwaitingClose = 0, balances = [], contacts = [], teacher, version, onSaved }) {
  // Дни, месяцы и время форматируются по выбранному языку, а не по системе компьютера.
  const { language, t } = useI18n();
  const [plannerOpen, setPlannerOpen] = useState(false);
  const twoColumns = useMediaQuery(TWO_COLUMNS);
  const [showAll, setShowAll] = useState(false);
  // false — календарь закрыт; иначе день, на котором он открыт (null — сегодня).
  const [calendarOpen, setCalendarOpen] = useState(false);
  // Урок из ленты, открытый на правку (перенос, Zoom, ученик).
  const [editingLesson, setEditingLesson] = useState(null);
  const [error, setError] = useState('');
  const now = Date.now();
  const upcoming = lessons
    // Урок, который уже начался, держится в ленте до своего окончания.
    .filter(lesson => lesson.status === 'scheduled' && new Date(lesson.startsAt).getTime() + lesson.durationMinutes * 60000 > now);
  const visible = showAll ? upcoming : upcoming.slice(0, VISIBLE_LESSONS);
  const dayFormatter = new Intl.DateTimeFormat(language, { weekday: 'short' });
  const dateFormatter = new Intl.DateTimeFormat(language, { day: '2-digit', month: 'short' });
  const timeFormatter = new Intl.DateTimeFormat(language, { hour: '2-digit', minute: '2-digit' });

  const closeCalendar = useCallback(() => setCalendarOpen(false), []);
  const closeLesson = async (id, status, noShow = false) => {
    if (noShow && !window.confirm(t('calendar.confirmNoShow', { date: `${dateFormatter.format(new Date(lessons.find(item => item.id === id)?.startsAt))} ${timeFormatter.format(new Date(lessons.find(item => item.id === id)?.startsAt))}` }))) return;
    setError('');
    try {
      await apiRequest(`/workspace/lessons/${id}/status`, { method: 'PATCH', body: noShow ? { status, noShow: true } : { status } });
      await onSaved();
    } catch (error) {
      setError(error.message);
    }
  };

  // Одинаковая лента показывает учителю ученика, а ученику его преподавателя.
  return <section className="schedule-overview" aria-labelledby="schedule-title">
    <header className="schedule-overview-header">
      <div><span>{t('schedule.live')}</span><h2 id="schedule-title">{t('schedule.next')}</h2></div>
      {/* Оплаченный остаток показан в блоке абонементов, здесь — сколько уроков стоит в расписании. */}
      <div className="schedule-balance"><strong>{lessonsScheduled}</strong><span>{t('schedule.scheduled')}</span></div>
      {teacher && <button className="schedule-add" onClick={() => setPlannerOpen(true)} disabled={!contacts.length}><Plus size={18} /><span>{t('schedule.plan')}</span></button>}
    </header>

    {/* Уроки слева, календарь справа — у учителя и у ученика. */}
    <div className="schedule-layout">
    <div className="schedule-lessons">
    <div className="schedule-timeline">
      {visible.length ? visible.map((lesson, index) => {
        const startsAt = new Date(lesson.startsAt);
        const counterpart = teacher ? lesson.student : lesson.teacher;
        return <article className={`schedule-slot ${isDarkSlot(index, twoColumns) ? 'is-dark' : ''}`} key={lesson.id}>
          <span className="schedule-slot-index">{String(index + 1).padStart(2, '0')}</span>
          {/* На планшете карточка во всю ширину: собеседник с фото слева, дата справа. */}
          <div className="schedule-slot-body">
            <time dateTime={lesson.startsAt}><small>{dayFormatter.format(startsAt)}</small><strong>{dateFormatter.format(startsAt)}</strong></time>
            <div className="schedule-slot-main"><span className="schedule-slot-person"><Avatar person={counterpart} size={34} /><strong>{counterpart?.name || t('common.accountUnavailable')}</strong></span><span><Clock3 size={14} />{timeFormatter.format(startsAt)} · {t('schedule.minutes', { count: lesson.durationMinutes })}</span></div>
          </div>
          <div className="schedule-slot-actions">
            {lesson.zoomUrl && <a href={lesson.zoomUrl} target="_blank" rel="noreferrer" className="workspace-icon" title={t('schedule.openZoom')} aria-label={t('schedule.openZoom')}><Video size={17} /></a>}
            {teacher && <button className="workspace-icon" title={t('schedule.editTitle')} aria-label={t('schedule.editTitle')} onClick={() => setEditingLesson(lesson)}><Pencil size={16} /></button>}
            {teacher && <button className="workspace-icon" title={t('schedule.complete')} aria-label={t('schedule.complete')} onClick={() => closeLesson(lesson.id, 'completed')}><Check size={17} /></button>}
            {teacher && startsAt <= new Date() && <button className="workspace-icon" title={t('calendar.noShow')} aria-label={t('calendar.noShow')} onClick={() => closeLesson(lesson.id, 'completed', true)}><UserX size={17} /></button>}
            {teacher && <button className="workspace-icon danger" title={t('schedule.cancelLesson')} aria-label={t('schedule.cancelLesson')} onClick={() => closeLesson(lesson.id, 'cancelled')}><X size={17} /></button>}
          </div>
        </article>;
      }) : <div className="schedule-empty"><CalendarDays size={22} /><p><strong>{t('schedule.empty')}</strong><span>{t(teacher ? 'schedule.emptyTeacher' : 'schedule.emptyStudent')}</span></p></div>}
    </div>
    {upcoming.length > VISIBLE_LESSONS && <button type="button" className="schedule-more" onClick={() => setShowAll(value => !value)} aria-expanded={showAll}>
      {showAll ? t('schedule.showLess') : t('schedule.showAll', { count: upcoming.length })}
    </button>}
    </div>
    {/* Напоминание «отметьте прошедшие уроки» нужно только учителю. */}
    <CalendarCard version={version} awaitingClose={teacher ? lessonsAwaitingClose : 0} onOpen={day => setCalendarOpen({ day })} />
    </div>
    {error && <p className="workspace-error" role="alert">{error}</p>}
    {plannerOpen && <LessonForm contacts={contacts} onClose={() => setPlannerOpen(false)} onSaved={onSaved} />}
    {editingLesson && <LessonForm key={editingLesson.id} contacts={contacts} editing={editingLesson} onClose={() => setEditingLesson(null)} onSaved={onSaved} />}
    {calendarOpen && <CalendarWindow teacher={teacher} contacts={contacts} balances={balances} version={version} initialDay={calendarOpen.day} onSaved={onSaved} onClose={closeCalendar} />}
  </section>;
}
