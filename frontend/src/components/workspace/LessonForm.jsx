import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { CalendarDays, X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { apiRequest } from '../../services/api.js';

const pad = value => String(value).padStart(2, '0');
// Значение для <input type="datetime-local"> по местному времени.
const localInput = value => {
  const date = new Date(value);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};
const DURATIONS = [30, 45, 60, 90, 120];

// Календарь открывает форму сразу на выбранный день, лента — с пустой датой.
// editing — существующий урок: форма заполнена его данными и сохраняет изменения (перенос, Zoom, ученик).
export function LessonForm({ contacts, onClose, onSaved, defaultStartsAt = '', defaultStudentId = '', editing = null }) {
  // Планировщик берёт весь пользовательский текст из общего словаря.
  const { t } = useI18n();
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { isSubmitting } } = useForm({
    defaultValues: editing
      ? { durationMinutes: editing.durationMinutes, startsAt: localInput(editing.startsAt), studentId: editing.student?.id ?? '', zoomUrl: editing.zoomUrl ?? '', notes: editing.notes ?? '' }
      : { durationMinutes: 60, startsAt: defaultStartsAt, studentId: defaultStudentId },
  });

  // Ученика можно поменять только у запланированного урока; у прошедшего правится время, Zoom и заметка.
  const studentLocked = Boolean(editing && editing.status !== 'scheduled');

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, []);

  const submit = async values => {
    setError('');
    try {
      if (studentLocked) values = { ...values, studentId: editing.student?.id };
      const body = { ...values, durationMinutes: Number(values.durationMinutes), startsAt: new Date(values.startsAt).toISOString() };
      // Время не меняли — отправляем исходное значение до секунды, чтобы сервер не счёл урок перенесённым.
      if (editing && values.startsAt === localInput(editing.startsAt)) body.startsAt = new Date(editing.startsAt).toISOString();
      await apiRequest(editing ? `/workspace/lessons/${editing.id}` : '/workspace/lessons', { method: editing ? 'PATCH' : 'POST', body });
      await onSaved();
      onClose();
    } catch (error) {
      setError(error.message);
    }
  };

  // Планирование урока вынесено в короткую форму поверх расписания.
  const durations = editing && !DURATIONS.includes(editing.durationMinutes) ? [...DURATIONS, editing.durationMinutes].sort((a, b) => a - b) : DURATIONS;
  return <div className="lesson-planner-backdrop" role="dialog" aria-modal="true" aria-label={t(editing ? 'schedule.editTitle' : 'schedule.plan')} onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <form className="lesson-planner" onSubmit={handleSubmit(submit)}>
      <header><span>{t(editing ? 'calendar.label' : 'schedule.newSession')}</span><h2>{t(editing ? 'schedule.editTitle' : 'schedule.planTitle')}</h2><button type="button" className="workspace-icon" aria-label={t('common.close')} onClick={onClose}><X size={18} /></button></header>
      <div className="lesson-planner-grid">
        <label>{t('schedule.student')}<select required disabled={studentLocked} {...register('studentId')}><option value="" disabled>{t('schedule.selectStudent')}</option>{contacts.map(student => <option key={student.id} value={student.id}>{student.name}</option>)}</select></label>
        <label>{t('schedule.dateTime')}<input type="datetime-local" required {...register('startsAt')} /></label>
        <label>{t('schedule.duration')}<select {...register('durationMinutes')}>{durations.map(count => <option value={count} key={count}>{t('schedule.minutes', { count })}</option>)}</select></label>
        <label>{t('schedule.zoom')}<input type="url" maxLength={2048} placeholder="https://zoom.us/..." {...register('zoomUrl')} /></label>
      </div>
      <label>{t('schedule.note')}<input maxLength={2000} placeholder={t('schedule.notePlaceholder')} {...register('notes')} /></label>
      {editing?.status === 'scheduled' && <p className="lesson-form-hint">{t('schedule.editHint')}</p>}
      {error && <p className="workspace-error" role="alert">{error}</p>}
      <footer><button type="button" className="button secondary" onClick={onClose}>{t('common.cancel')}</button><button className="button primary" disabled={isSubmitting}><CalendarDays size={17} />{t(isSubmitting ? (editing ? 'balance.saving' : 'schedule.planning') : editing ? 'schedule.saveLesson' : 'schedule.add')}</button></footer>
    </form>
  </div>;
}
