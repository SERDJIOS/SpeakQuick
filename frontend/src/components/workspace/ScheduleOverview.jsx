import { useCallback, useState } from 'react';
import { CalendarDays, Check, Clock3, Plus, Video, X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { apiRequest } from '../../services/api.js';
import { CalendarCard, CalendarWindow } from './LessonCalendar.jsx';
import { LessonForm } from './LessonForm.jsx';
import { Avatar } from '../profile/Avatar.jsx';

export function ScheduleOverview({ lessons = [], lessonsScheduled = 0, lessonsAwaitingClose = 0, balances = [], contacts = [], teacher, version, onSaved }) {
  // Дни, месяцы и время форматируются по выбранному языку, а не по системе компьютера.
  const { language, t } = useI18n();
  const [plannerOpen, setPlannerOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [error, setError] = useState('');
  const now = Date.now();
  const upcoming = lessons
    // Урок, который уже начался, держится в ленте до своего окончания.
    .filter(lesson => lesson.status === 'scheduled' && new Date(lesson.startsAt).getTime() + lesson.durationMinutes * 60000 > now)
    .slice(0, 4);
  const dayFormatter = new Intl.DateTimeFormat(language, { weekday: 'short' });
  const dateFormatter = new Intl.DateTimeFormat(language, { day: '2-digit', month: 'short' });
  const timeFormatter = new Intl.DateTimeFormat(language, { hour: '2-digit', minute: '2-digit' });

  const closeCalendar = useCallback(() => setCalendarOpen(false), []);
  const closeLesson = async (id, status) => {
    setError('');
    try {
      await apiRequest(`/workspace/lessons/${id}/status`, { method: 'PATCH', body: { status } });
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

    <div className={teacher ? 'schedule-layout' : undefined}>
    <div className="schedule-timeline">
      {upcoming.length ? upcoming.map((lesson, index) => {
        const startsAt = new Date(lesson.startsAt);
        const counterpart = teacher ? lesson.student : lesson.teacher;
        return <article className="schedule-slot" key={lesson.id}>
          <span className="schedule-slot-index">0{index + 1}</span>
          <time dateTime={lesson.startsAt}><small>{dayFormatter.format(startsAt)}</small><strong>{dateFormatter.format(startsAt)}</strong></time>
          <div className="schedule-slot-main"><span className="schedule-slot-person"><Avatar person={counterpart} size={34} /><strong>{counterpart?.name || t('common.accountUnavailable')}</strong></span><span><Clock3 size={14} />{timeFormatter.format(startsAt)} · {t('schedule.minutes', { count: lesson.durationMinutes })}</span></div>
          <div className="schedule-slot-actions">
            {lesson.zoomUrl && <a href={lesson.zoomUrl} target="_blank" rel="noreferrer" className="workspace-icon" title={t('schedule.openZoom')} aria-label={t('schedule.openZoom')}><Video size={17} /></a>}
            {teacher && <button className="workspace-icon" title={t('schedule.complete')} aria-label={t('schedule.complete')} onClick={() => closeLesson(lesson.id, 'completed')}><Check size={17} /></button>}
            {teacher && <button className="workspace-icon danger" title={t('schedule.cancelLesson')} aria-label={t('schedule.cancelLesson')} onClick={() => closeLesson(lesson.id, 'cancelled')}><X size={17} /></button>}
          </div>
        </article>;
      }) : <div className="schedule-empty"><CalendarDays size={22} /><p><strong>{t('schedule.empty')}</strong><span>{t(teacher ? 'schedule.emptyTeacher' : 'schedule.emptyStudent')}</span></p></div>}
    </div>
    {teacher && <CalendarCard version={version} awaitingClose={lessonsAwaitingClose} onOpen={() => setCalendarOpen(true)} />}
    </div>
    {error && <p className="workspace-error" role="alert">{error}</p>}
    {plannerOpen && <LessonForm contacts={contacts} onClose={() => setPlannerOpen(false)} onSaved={onSaved} />}
    {calendarOpen && <CalendarWindow teacher={teacher} contacts={contacts} balances={balances} version={version} onSaved={onSaved} onClose={closeCalendar} />}
  </section>;
}
