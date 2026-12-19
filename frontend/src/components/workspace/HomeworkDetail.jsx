import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { CheckCheck, ExternalLink, Link2, MonitorPlay, Paperclip, Pencil, PlayCircle, Send, X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { apiRequest, createFileLink, uploadApiForm } from '../../services/api.js';
import { FileRow, IconButton, fileErrorMessage, uploadErrorMessage } from './FileCard.jsx';
import { HomeworkEditor } from './HomeworkEditor.jsx';

const GRADES = ['excellent', 'good', 'needs_practice'];

// Экран задания у ученика и у учителя: заголовок, одна строка со статусом и сроком,
// дальше белые карточки «Задание», «Ответ», «Отзыв» и форма с одинаковыми кнопками.
export function HomeworkDetail({ homework, teacher, onSaved }) {
  // Детали, оценки и дата задания синхронизированы с выбранным языком.
  const { language, t } = useI18n();
  const [error, setError] = useState('');
  // Учитель открыл задание на правку: вместо карточки задания показывается форма.
  const [editing, setEditing] = useState(false);
  const statusLabels = { assigned: t('workspace.assigned'), submitted: t('workspace.awaitingReview'), reviewed: t('workspace.reviewed') };
  const gradeLabels = { excellent: t('grade.excellent'), good: t('grade.good'), needs_practice: t('grade.needsPractice') };
  const formatDate = value => new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
  const { register, handleSubmit, watch, formState: { isSubmitting } } = useForm({ defaultValues: { grade: 'good' } });
  const grade = watch('grade');
  // Файл к ответу ученика: готовый документ, фото страниц тетради, запись.
  const [answerFile, setAnswerFile] = useState(null);
  // Поле выбора файла пересоздаётся после «Убрать», иначе тот же файл нельзя выбрать повторно.
  const [fileInputKey, setFileInputKey] = useState(0);
  const [progress, setProgress] = useState(null);
  const removeAnswerFile = () => { setAnswerFile(null); setFileInputKey(key => key + 1); };
  const submit = async values => {
    setError('');
    try {
      if (teacher) {
        await apiRequest(`/workspace/homework/${homework.id}/review`, { method: 'POST', body: values });
      } else {
        if (!values.answer?.trim() && !answerFile) { setError(t('detail.answerRequired')); return; }
        const body = new FormData();
        body.append('answer', values.answer || '');
        if (answerFile) body.append('attachment', answerFile);
        setProgress(answerFile ? 0 : null);
        await uploadApiForm(`/workspace/homework/${homework.id}/submit`, body, setProgress);
      }
      await onSaved();
    } catch (error) { setError(uploadErrorMessage(error, t)); } finally { setProgress(null); }
  };
  const uploading = isSubmitting && progress !== null && progress < 100 ? ` · ${progress}%` : '';
  const showForm = (!teacher && homework.status === 'assigned') || (teacher && homework.status === 'submitted');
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
      .catch(error => { if (!cancelled) setPlaybackFailed(fileErrorMessage(error, t) || true); });
    return () => { cancelled = true; };
  }, [attachmentPath, media]);
  const host = url => { try { return new URL(url).hostname; } catch { return url; } };
  const answerId = `answer-${homework.id}`;

  return <article className="workspace-detail hd" aria-label={t('detail.label')}>
    <header className="hd-head">
      <div className="hd-title-row">
        <h2 className="hd-title">{homework.title}</h2>
        {teacher && !editing && <button type="button" className="hd-btn hd-edit" onClick={() => setEditing(true)}><Pencil size={16} aria-hidden="true" />{t('homeworkEdit.open')}</button>}
      </div>
      <p className="hd-meta">
        <span className={`hd-status is-${homework.status}`}>{statusLabels[homework.status]}</span>
        <span>{teacher ? homework.student?.name : homework.teacher?.name}</span>
        <span>{homework.dueAt ? t('detail.due', { date: formatDate(homework.dueAt) }) : t('workspace.noDueDate')}</span>
      </p>
    </header>

    {/* Задание: текст, видео или аудио и всё, что приложил учитель. Без заголовка — название уже сверху. */}
    {editing && <HomeworkEditor key={homework.id} homework={homework} onCancel={() => setEditing(false)} onSaved={onSaved} />}
    {!editing && <section className="hd-card" aria-label={t('detail.task')}>
      {homework.instructions && <p className="hd-text">{homework.instructions}</p>}
      {media && <figure className={`workspace-player workspace-player--${media}`}>
        {playbackFailed
          ? <p className="workspace-player-fallback"><PlayCircle size={28} aria-hidden="true" />{typeof playbackFailed === 'string' ? playbackFailed : t('detail.playbackFailed')}</p>
          : mediaSrc
            ? media === 'video'
              ? <video src={mediaSrc} controls playsInline preload="metadata" onError={() => setPlaybackFailed(true)} aria-label={homework.attachment.name} />
              : <audio src={mediaSrc} controls preload="metadata" onError={() => setPlaybackFailed(true)} aria-label={homework.attachment.name} />
            : <div className="workspace-player-loading" role="status" aria-label={t('common.loading')} />}
      </figure>}
      {(homework.attachment || homework.resourceUrl || homework.zoomUrl) && <div className="hd-files">
        {homework.attachment && <FileRow path={attachmentPath} file={homework.attachment} onError={setError} />}
        {homework.resourceUrl && <LinkRow icon={Link2} title={t('detail.openMaterial')} url={homework.resourceUrl} host={host(homework.resourceUrl)} label={t('file.open')} />}
        {homework.zoomUrl && <LinkRow icon={MonitorPlay} title={t('detail.watchZoom')} url={homework.zoomUrl} host={host(homework.zoomUrl)} label={t('file.open')} />}
      </div>}
    </section>}

    {homework.submission && <section className="hd-card">
      <div className="hd-card-head">
        <h3 className="hd-card-title">{t(teacher ? 'detail.studentAnswer' : 'detail.yourAnswer')}</h3>
        <time className="hd-card-note" dateTime={homework.submission.submittedAt}>{formatDate(homework.submission.submittedAt)}</time>
      </div>
      {homework.submission.answer && <p className="hd-text">{homework.submission.answer}</p>}
      {homework.submission.attachment && <div className="hd-files">
        <FileRow path={`/workspace/homework/${homework.id}/attachments/${homework.submission.attachment.id}`} file={homework.submission.attachment} onError={setError} />
      </div>}
    </section>}

    {homework.status === 'reviewed' && <section className="hd-card is-feedback">
      <div className="hd-card-head">
        <h3 className="hd-card-title">{t('detail.teacherFeedback')}</h3>
        <span className={`hd-grade is-${homework.submission.grade}`}>{gradeLabels[homework.submission.grade]}</span>
      </div>
      <p className="hd-text">{homework.submission.feedback}</p>
    </section>}

    {/* Ошибка открытия или скачивания файла видна и там, где формы уже нет. */}
    {error && !showForm && <p className="workspace-error" role="alert">{error}</p>}

    {showForm && <form className="hd-card hd-form" onSubmit={handleSubmit(submit)}>
      {teacher ? <>
        <fieldset className="hd-grades">
          <legend className="hd-card-title">{t('detail.grade')}</legend>
          {GRADES.map(value => <label key={value} className={grade === value ? 'is-checked' : ''}>
            <input type="radio" value={value} {...register('grade')} />{gradeLabels[value]}
          </label>)}
        </fieldset>
        <label className="hd-card-title" htmlFor={answerId}>{t('detail.feedback')}</label>
        <textarea id={answerId} rows={5} required maxLength={10000} placeholder={t('detail.feedbackPlaceholder')} {...register('feedback')} />
      </> : <>
        <label className="hd-card-title" htmlFor={answerId}>{t('detail.yourAnswer')}</label>
        <textarea id={answerId} rows={6} maxLength={20000} placeholder={t('detail.answerPlaceholder')} {...register('answer')} />
        {answerFile && <div className="hd-files">
          <FileRow file={answerFile} actions={<IconButton icon={X} label={t('send.removeFile')} onClick={removeAnswerFile} disabled={isSubmitting} />} />
        </div>}
      </>}
      {error && <p className="workspace-error" role="alert">{error}</p>}
      <div className="hd-actions">
        {/* Без accept: на телефоне можно выбрать документ, фото из галереи или сразу снять камерой. */}
        {!teacher && <label className={`hd-btn${isSubmitting ? ' is-disabled' : ''}`}>
          <Paperclip size={18} aria-hidden="true" />{t(answerFile ? 'detail.replaceFile' : 'detail.attachFile')}
          <input key={fileInputKey} type="file" disabled={isSubmitting} onChange={event => { setAnswerFile(event.target.files?.[0] || null); setError(''); }} />
        </label>}
        <button className="hd-btn is-primary" disabled={isSubmitting}>
          {teacher ? <CheckCheck size={18} aria-hidden="true" /> : <Send size={18} aria-hidden="true" />}
          {t(isSubmitting ? 'auth.saving' : teacher ? 'detail.sendFeedback' : 'detail.submitAnswer')}{uploading}
        </button>
      </div>
    </form>}
  </article>;
}

// Ссылка на материал или запись Zoom — в том же виде, что и файл.
function LinkRow({ icon: Icon, title, url, host, label }) {
  return <div className="hd-file">
    <span className="hd-file-icon" aria-hidden="true"><Icon size={20} /></span>
    <span className="hd-file-name"><strong>{title}</strong><small>{host}</small></span>
    <span className="hd-file-actions">
      <a className="hd-icon-btn" href={url} target="_blank" rel="noreferrer" aria-label={`${label}: ${title}`} data-tip={label}><ExternalLink size={18} aria-hidden="true" /></a>
    </span>
  </div>;
}

// Встроенный плеер показывается для видео и аудио; тип берётся из MIME или расширения файла.
function mediaKind({ mimeType = '', name = '' }) {
  if (/^video\//i.test(mimeType) || /\.(mp4|m4v|mov|webm|ogv)$/i.test(name)) return 'video';
  if (/^audio\//i.test(mimeType) || /\.(mp3|m4a|aac|wav|ogg|oga)$/i.test(name)) return 'audio';
  return null;
}
