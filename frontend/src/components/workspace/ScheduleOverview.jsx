import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { CalendarDays, Check, Clock3, Plus, Video, X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { apiRequest } from '../../services/api.js';

function LessonForm({ contacts, onClose, onSaved }) {
  // Планировщик берёт весь пользовательский текст из общего словаря.
  const { t } = useI18n();
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { isSubmitting } } = useForm({
    defaultValues: { durationMinutes: 60 },
  });

  const submit = async values => {
    setError('');
    try {
      await apiRequest('/workspace/lessons', {
        method: 'POST',
        body: { ...values, startsAt: new Date(values.startsAt).toISOString() },
      });
      await onSaved();
      onClose();
    } catch (error) {
      setError(error.message);
    }
  };

  // Планирование урока вынесено в короткую форму поверх расписания.
  return <div className="lesson-planner-backdrop" role="dialog" aria-modal="true" aria-label={t('schedule.plan')} onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <form className="lesson-planner" onSubmit={handleSubmit(submit)}>
      <header><span>{t('schedule.newSession')}</span><h2>{t('schedule.planTitle')}</h2><button type="button" className="workspace-icon" aria-label={t('common.close')} onClick={onClose}><X size={18} /></button></header>
      <div className="lesson-planner-grid">
        <label>{t('schedule.student')}<select required defaultValue="" {...register('studentId')}><option value="" disabled>{t('schedule.selectStudent')}</option>{contacts.map(student => <option key={student.id} value={student.id}>{student.name}</option>)}</select></label>
        <label>{t('schedule.dateTime')}<input type="datetime-local" required {...register('startsAt')} /></label>
        <label>{t('schedule.duration')}<select {...register('durationMinutes')}>{[30, 45, 60, 90, 120].map(count => <option value={count} key={count}>{t('schedule.minutes', { count })}</option>)}</select></label>
        <label>{t('schedule.zoom')}<input type="url" maxLength={2048} placeholder="https://zoom.us/..." {...register('zoomUrl')} /></label>
      </div>
      <label>{t('schedule.note')}<input maxLength={2000} placeholder={t('schedule.notePlaceholder')} {...register('notes')} /></label>
      {error && <p className="workspace-error" role="alert">{error}</p>}
      <footer><button type="button" className="button secondary" onClick={onClose}>{t('common.cancel')}</button><button className="button primary" disabled={isSubmitting}><CalendarDays size={17} />{t(isSubmitting ? 'schedule.planning' : 'schedule.add')}</button></footer>
    </form>
  </div>;
}

export function ScheduleOverview({ lessons = [], lessonsRemaining = 0, contacts = [], teacher, onSaved }) {
  // Дни, месяцы и время форматируются по выбранному языку, а не по системе компьютера.
  const { language, t } = useI18n();
  const [plannerOpen, setPlannerOpen] = useState(false);
  const [error, setError] = useState('');
  const now = Date.now();
  const upcoming = lessons
    .filter(lesson => lesson.status === 'scheduled' && new Date(lesson.startsAt).getTime() >= now)
    .slice(0, 4);
  const dayFormatter = new Intl.DateTimeFormat(language, { weekday: 'short' });
  const dateFormatter = new Intl.DateTimeFormat(language, { day: '2-digit', month: 'short' });
  const timeFormatter = new Intl.DateTimeFormat(language, { hour: '2-digit', minute: '2-digit' });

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
      <div className="schedule-balance"><strong>{lessonsRemaining}</strong><span>{t('schedule.remaining')}</span></div>
      {teacher && <button className="schedule-add" onClick={() => setPlannerOpen(true)} disabled={!contacts.length}><Plus size={18} /><span>{t('schedule.plan')}</span></button>}
    </header>

    <div className="schedule-timeline">
      {upcoming.length ? upcoming.map((lesson, index) => {
        const startsAt = new Date(lesson.startsAt);
        const counterpart = teacher ? lesson.student : lesson.teacher;
        return <article className="schedule-slot" key={lesson.id}>
          <span className="schedule-slot-index">0{index + 1}</span>
          <time dateTime={lesson.startsAt}><small>{dayFormatter.format(startsAt)}</small><strong>{dateFormatter.format(startsAt)}</strong></time>
          <div className="schedule-slot-main"><strong>{counterpart?.name || t('common.accountUnavailable')}</strong><span><Clock3 size={14} />{timeFormatter.format(startsAt)} · {t('schedule.minutes', { count: lesson.durationMinutes })}</span></div>
          <div className="schedule-slot-actions">
            {lesson.zoomUrl && <a href={lesson.zoomUrl} target="_blank" rel="noreferrer" className="workspace-icon" title={t('schedule.openZoom')} aria-label={t('schedule.openZoom')}><Video size={17} /></a>}
            {teacher && <button className="workspace-icon" title={t('schedule.complete')} aria-label={t('schedule.complete')} onClick={() => closeLesson(lesson.id, 'completed')}><Check size={17} /></button>}
            {teacher && <button className="workspace-icon danger" title={t('schedule.cancelLesson')} aria-label={t('schedule.cancelLesson')} onClick={() => closeLesson(lesson.id, 'cancelled')}><X size={17} /></button>}
          </div>
        </article>;
      }) : <div className="schedule-empty"><CalendarDays size={22} /><p><strong>{t('schedule.empty')}</strong><span>{t(teacher ? 'schedule.emptyTeacher' : 'schedule.emptyStudent')}</span></p></div>}
    </div>
    {error && <p className="workspace-error" role="alert">{error}</p>}
    {plannerOpen && <LessonForm contacts={contacts} onClose={() => setPlannerOpen(false)} onSaved={onSaved} />}
  </section>;
}
