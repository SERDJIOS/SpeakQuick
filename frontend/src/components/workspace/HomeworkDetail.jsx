import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { CheckCheck, Download, ExternalLink, Link2, MonitorPlay, Paperclip, PlayCircle, Send, X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { apiRequest, createFileLink, downloadApiFile, uploadApiForm } from '../../services/api.js';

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
  const { register, handleSubmit, watch, setValue, formState: { isSubmitting } } = useForm();
  const [progress, setProgress] = useState(null);
  const answerFile = watch('attachment')?.[0];
  const submit = async values => {
    setError('');
    try {
      if (teacher) {
        await apiRequest(`/workspace/homework/${homework.id}/review`, { method: 'POST', body: values });
      } else {
        // Ответ уходит формой: текст и, если выбран, файл. С файлом текст можно не писать.
        const file = values.attachment?.[0];
        if (!file && !values.answer?.trim()) { setError(t('detail.answerOrFile')); return; }
        const body = new FormData();
        body.append('answer', values.answer || '');
        if (file) body.append('attachment', file);
        await uploadApiForm(`/workspace/homework/${homework.id}/submit`, body, setProgress);
      }
      await onSaved();
    } catch (error) { setError(error.message); }
    finally { setProgress(null); }
  };
  const uploading = isSubmitting && progress !== null && progress < 100 ? ` · ${progress}%` : '';
  const attachmentPath = homework.attachment && `/workspace/homework/${homework.id}/attachments/${homework.attachment.id}`;
  const media = homework.attachment && mediaKind(homework.attachment);
  const [mediaSrc, setMediaSrc] = useState('');
  // true — браузер не смог воспроизвести файл; строка — причина от сервера (например, файл удалён).
  const [playbackFailed, setPlaybackFailed] = useState(false);
  useEffect(() => {
    // Ссылка для плеера запрашивается сразу при открытии задания — видео готово к просмотру.
    if (!media) return undefined;
    let cancelled = false;
    setMediaSrc('');
    setPlaybackFailed(false);
    createFileLink(attachmentPath, 'stream')
      .then(url => { if (!cancelled) setMediaSrc(url); })
      .catch(error => { if (!cancelled) setPlaybackFailed(error.message || true); });
    return () => { cancelled = true; };
  }, [attachmentPath, media]);
  const downloadAttachment = async (path = attachmentPath) => {
    setError('');
    try {
      await downloadApiFile(path);
    } catch (error) { setError(error.message); }
  };
  const answerAttachment = homework.submission?.attachment;

  return <section className="workspace-detail" aria-label={t('detail.label')}>
    <div className="workspace-detail-badges">
      <span className={`work-type-badge ${homework.workType || 'homework'}`}>{workTypeLabels[homework.workType] || workTypeLabels.homework}</span>
      <span className={`homework-status ${homework.status}`}>{statusLabels[homework.status]}</span>
    </div>
    <h2>{homework.title}</h2>
    <p className="workspace-meta">{teacher ? homework.student?.name : homework.teacher?.name} · {formatDate(homework.dueAt)}</p>
    <p className="workspace-content">{homework.instructions}</p>
    {media && <figure className={`workspace-player workspace-player--${media}`}>
      {playbackFailed
        ? <p className="workspace-player-fallback"><PlayCircle size={28} aria-hidden="true" />{typeof playbackFailed === 'string' ? playbackFailed : t('detail.playbackFailed')}</p>
        : mediaSrc
          ? media === 'video'
            ? <video src={mediaSrc} controls playsInline preload="metadata" onError={() => setPlaybackFailed(true)} aria-label={homework.attachment.name} />
            : <audio src={mediaSrc} controls preload="metadata" onError={() => setPlaybackFailed(true)} aria-label={homework.attachment.name} />
          : <div className="workspace-player-loading" role="status" aria-label={t('common.loading')} />}
      <figcaption><span>{t(media === 'video' ? 'detail.video' : 'detail.audio')}</span>{homework.attachment.name}</figcaption>
    </figure>}
    {/* Материалы показываются одинаково учителю и назначенному ученику. */}
    {(homework.attachment || homework.resourceUrl || homework.zoomUrl) && <div className="workspace-materials">
      <h3>{t('detail.lessonMaterials')}</h3>
      {homework.attachment && <button type="button" onClick={() => downloadAttachment()}>
        <Download size={18} /><span><strong>{homework.attachment.name}</strong><small>{formatFileSize(homework.attachment.size)}</small></span>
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
      {homework.submission.answer && <p className="workspace-content">{homework.submission.answer}</p>}
      {answerAttachment && <div className="workspace-materials">
        <button type="button" onClick={() => downloadAttachment(`/workspace/homework/${homework.id}/attachments/${answerAttachment.id}`)}
          aria-label={t('detail.downloadAnswerFile', { name: answerAttachment.name })}>
          <Download size={18} /><span><strong>{answerAttachment.name}</strong><small>{formatFileSize(answerAttachment.size)}</small></span>
        </button>
      </div>}
    </div>}
    {homework.status === 'reviewed' && <div className="workspace-feedback">
      <h3>{t('detail.teacherFeedback')} <span className="homework-status reviewed">{gradeLabels[homework.submission.grade]}</span></h3>
      <p className="workspace-content">{homework.submission.feedback}</p>
    </div>}
    {((!teacher && homework.status === 'assigned') || (teacher && homework.status === 'submitted')) && <form onSubmit={handleSubmit(submit)}>
      {teacher ? <>
        <label>{t('detail.grade')}<select required defaultValue="good" {...register('grade')}>{Object.entries(gradeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>{t('detail.feedback')}<textarea rows={5} required maxLength={10000} {...register('feedback')} /></label>
      </> : <>
        <label>{t('detail.yourAnswer')}<textarea rows={7} maxLength={20000} {...register('answer')} /></label>
        {/* Выбранный файл показывается карточкой над кнопками, его можно убрать до отправки. */}
        {answerFile && <div className="send-attach-card answer-attach is-filled">
          <span className="send-file"><Paperclip size={16} aria-hidden="true" /><span>{answerFile.name}</span><small>{formatFileSize(answerFile.size)}</small>
            <button type="button" disabled={isSubmitting} onClick={() => setValue('attachment', null)} aria-label={t('send.removeFile')}><X size={15} /></button></span>
        </div>}
      </>}
      {error && <p className="workspace-error" role="alert">{error}</p>}
      <div className="answer-actions">
        <button className="button primary" disabled={isSubmitting}>{teacher ? <CheckCheck size={17} /> : <Send size={17} />}{t(isSubmitting ? 'auth.saving' : teacher ? 'detail.sendFeedback' : 'detail.submitAnswer')}{uploading}</button>
        {/* Файл к ответу: фото тетради, аудио, документ — рядом с кнопкой отправки. */}
        {!teacher && <label className={`button secondary answer-attach-pick ${answerFile ? 'is-hidden' : ''}`}>
          <Paperclip size={17} aria-hidden="true" />{t('detail.attachFile')}
          <input type="file" disabled={isSubmitting} {...register('attachment')} />
        </label>}
      </div>
    </form>}
  </section>;
}

// Видео и архивы весят гигабайты, поэтому размер подбирает подходящую единицу.
function formatFileSize(bytes) {
  const units = ['KB', 'MB', 'GB'];
  let value = Math.max(1, bytes / 1024);
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit++; }
  return `${value >= 10 || unit === 0 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
}

// Встроенный плеер показывается для видео и аудио; тип берётся из MIME или расширения файла.
function mediaKind({ mimeType = '', name = '' }) {
  if (/^video\//i.test(mimeType) || /\.(mp4|m4v|mov|webm|ogv)$/i.test(name)) return 'video';
  if (/^audio\//i.test(mimeType) || /\.(mp3|m4a|aac|wav|ogg|oga)$/i.test(name)) return 'audio';
  return null;
}
