import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { CalendarDays, X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { apiRequest } from '../../services/api.js';

// Календарь открывает форму сразу на выбранный день, лента — с пустой датой.
export function LessonForm({ contacts, onClose, onSaved, defaultStartsAt = '', defaultStudentId = '' }) {
  // Планировщик берёт весь пользовательский текст из общего словаря.
  const { t } = useI18n();
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { isSubmitting } } = useForm({
    defaultValues: { durationMinutes: 60, startsAt: defaultStartsAt, studentId: defaultStudentId },
  });

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, []);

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
        <label>{t('schedule.student')}<select required {...register('studentId')}><option value="" disabled>{t('schedule.selectStudent')}</option>{contacts.map(student => <option key={student.id} value={student.id}>{student.name}</option>)}</select></label>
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
