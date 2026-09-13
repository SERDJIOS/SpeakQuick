import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { CheckCheck, Download, ExternalLink, Link2, MonitorPlay, Send } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { apiRequest, downloadApiFile } from '../../services/api.js';

export function HomeworkDetail({ homework, teacher, onSaved }) {
  // Детали, оценки и дата задания синхронизированы с выбранным языком.
  const { language, t } = useI18n();
  const [error, setError] = useState('');
  const statusLabels = { assigned: t('workspace.assigned'), submitted: t('workspace.awaitingReview'), reviewed: t('workspace.reviewed') };
  const workTypeLabels = { homework: t('workspace.homework'), classwork: t('workspace.classwork') };
  const gradeLabels = { excellent: t('grade.excellent'), good: t('grade.good'), needs_practice: t('grade.needsPractice') };
  const formatDate = value => value
    ? new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
    : t('workspace.noDueDate');
  const { register, handleSubmit, formState: { isSubmitting } } = useForm();
  const submit = async values => {
    setError('');
    try {
      await apiRequest(`/workspace/homework/${homework.id}/${teacher ? 'review' : 'submit'}`, { method: 'POST', body: values });
      await onSaved();
    } catch (error) { setError(error.message); }
  };
  const downloadAttachment = async () => {
    setError('');
    try {
      await downloadApiFile(`/workspace/homework/${homework.id}/attachments/${homework.attachment.id}`, homework.attachment.name);
    } catch (error) { setError(error.message); }
  };

  return <section className="workspace-detail" aria-label={t('detail.label')}>
    <div className="workspace-detail-badges">
      <span className={`work-type-badge ${homework.workType || 'homework'}`}>{workTypeLabels[homework.workType] || workTypeLabels.homework}</span>
      <span className={`homework-status ${homework.status}`}>{statusLabels[homework.status]}</span>
    </div>
    <h2>{homework.title}</h2>
    <p className="workspace-meta">{teacher ? homework.student?.name : homework.teacher?.name} · {formatDate(homework.dueAt)}</p>
    <p className="workspace-content">{homework.instructions}</p>
    {/* Материалы показываются одинаково учителю и назначенному ученику. */}
    {(homework.attachment || homework.resourceUrl || homework.zoomUrl) && <div className="workspace-materials">
      <h3>{t('detail.lessonMaterials')}</h3>
      {homework.attachment && <button type="button" onClick={downloadAttachment}>
        <Download size={18} /><span><strong>{homework.attachment.name}</strong><small>{Math.max(1, Math.round(homework.attachment.size / 1024))} KB</small></span>
      </button>}
      {homework.resourceUrl && <a href={homework.resourceUrl} target="_blank" rel="noreferrer">
        <Link2 size={18} /><span><strong>{t('detail.openMaterial')}</strong><small>{new URL(homework.resourceUrl).hostname}</small></span><ExternalLink size={16} />
      </a>}
      {homework.zoomUrl && <a href={homework.zoomUrl} target="_blank" rel="noreferrer">
        <MonitorPlay size={18} /><span><strong>{t('detail.watchZoom')}</strong><small>{new URL(homework.zoomUrl).hostname}</small></span><ExternalLink size={16} />
      </a>}
    </div>}
    {homework.submission && <div className="workspace-submission">
      <h3>{t('detail.studentAnswer')}</h3>
      <p className="workspace-meta">{formatDate(homework.submission.submittedAt)}</p>
      <p className="workspace-content">{homework.submission.answer}</p>
    </div>}
    {homework.status === 'reviewed' && <div className="workspace-feedback">
      <h3>{t('detail.teacherFeedback')} <span className="homework-status reviewed">{gradeLabels[homework.submission.grade]}</span></h3>
      <p className="workspace-content">{homework.submission.feedback}</p>
    </div>}
    {((!teacher && homework.status === 'assigned') || (teacher && homework.status === 'submitted')) && <form onSubmit={handleSubmit(submit)}>
      {teacher ? <>
        <label>{t('detail.grade')}<select required defaultValue="good" {...register('grade')}>{Object.entries(gradeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>{t('detail.feedback')}<textarea rows={5} required maxLength={10000} {...register('feedback')} /></label>
      </> : <label>{t('detail.yourAnswer')}<textarea rows={7} required maxLength={20000} {...register('answer')} /></label>}
      {error && <p className="workspace-error" role="alert">{error}</p>}
      <button className="button primary" disabled={isSubmitting}>{teacher ? <CheckCheck size={17} /> : <Send size={17} />}{t(isSubmitting ? 'auth.saving' : teacher ? 'detail.sendFeedback' : 'detail.submitAnswer')}</button>
    </form>}
  </section>;
}
