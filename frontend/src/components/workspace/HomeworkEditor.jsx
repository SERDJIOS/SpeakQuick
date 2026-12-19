import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link2, MonitorPlay, Upload } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { uploadApiForm } from '../../services/api.js';
import { uploadErrorMessage } from './FileCard.jsx';

const pad = value => String(value).padStart(2, '0');
// Срок для <input type="datetime-local"> по местному времени.
const localInput = value => {
  if (!value) return '';
  const date = new Date(value);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

// Учитель исправляет отправленное задание (домашнее или классное) прямо на его экране:
// название, текст, срок, ссылки и файл. Ответ ученика и проверка не меняются.
export function HomeworkEditor({ homework, onCancel, onSaved }) {
  const { t } = useI18n();
  const [error, setError] = useState('');
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(null);
  const { register, handleSubmit, formState: { isSubmitting } } = useForm({
    defaultValues: {
      title: homework.title, instructions: homework.instructions ?? '', dueAt: localInput(homework.dueAt),
      resourceUrl: homework.resourceUrl ?? '', zoomUrl: homework.zoomUrl ?? '',
    },
  });
  const save = async values => {
    setError('');
    try {
      const body = new FormData();
      body.append('title', values.title.trim());
      body.append('instructions', values.instructions.trim());
      // Срок не меняли — отправляем исходный до секунды; пустое поле — задание без срока.
      body.append('dueAt', !values.dueAt ? '' : values.dueAt === localInput(homework.dueAt) ? homework.dueAt : new Date(values.dueAt).toISOString());
      body.append('resourceUrl', values.resourceUrl.trim());
      body.append('zoomUrl', values.zoomUrl.trim());
      if (file) body.append('attachment', file);
      setProgress(file ? 0 : null);
      await uploadApiForm(`/workspace/homework/${homework.id}`, body, setProgress, 'PATCH');
      await onSaved();
      onCancel();
    } catch (failure) { setError(uploadErrorMessage(failure, t)); } finally { setProgress(null); }
  };
  const busy = isSubmitting;
  const uploading = busy && progress !== null && progress < 100 ? ` · ${progress}%` : '';

  return <form className="hd-card hd-form hw-edit" onSubmit={handleSubmit(save)} aria-label={t('homeworkEdit.title')}>
    <h3 className="hd-card-title">{t('homeworkEdit.title')}</h3>
    <label className="send-field"><span>{t('assignment.title')}</span>
      <input required maxLength={160} disabled={busy} {...register('title', { validate: value => Boolean(value.trim()) })} />
    </label>
    <label className="send-field"><span>{t('send.task')}</span>
      <textarea required rows={5} maxLength={10000} disabled={busy} {...register('instructions', { validate: value => Boolean(value.trim()) })} />
    </label>
    <label className="send-field"><span>{t('assignment.deadline')}<small>{t('assignment.optional')}</small></span>
      <input type="datetime-local" disabled={busy} {...register('dueAt')} />
    </label>
    <div className="hw-edit-links">
      <label className="send-field"><span><Link2 size={15} aria-hidden="true" /> {t('send.link')}<small>{t('assignment.optional')}</small></span>
        <input type="url" maxLength={2048} placeholder="https://" disabled={busy} {...register('resourceUrl')} />
      </label>
      <label className="send-field"><span><MonitorPlay size={15} aria-hidden="true" /> {t('send.zoom')}<small>{t('assignment.optional')}</small></span>
        <input type="url" maxLength={2048} placeholder="https://zoom.us/rec/…" disabled={busy} {...register('zoomUrl')} />
      </label>
    </div>
    <div className="material-edit-file">
      <label className={`hd-btn${busy ? ' is-disabled' : ''}`}>
        <Upload size={17} aria-hidden="true" />{t(homework.attachment ? 'materials.replaceFile' : 'materials.addFile')}
        <input type="file" disabled={busy} onChange={event => setFile(event.target.files?.[0] || null)} />
      </label>
      <span>{file ? t('materials.newFile', { name: file.name }) : homework.attachment ? t('materials.currentFile', { name: homework.attachment.name }) : t('materials.noFile')}</span>
    </div>
    <p className="material-edit-hint">{t(homework.status === 'reviewed' ? 'homeworkEdit.hintReviewed' : 'homeworkEdit.hint')}</p>
    {error && <p className="workspace-error" role="alert">{error}</p>}
    <div className="hd-actions">
      <button type="button" className="hd-btn" onClick={onCancel} disabled={busy}>{t('common.cancel')}</button>
      <button className="hd-btn is-primary" disabled={busy}>{busy ? `${t('materials.saving')}${uploading}` : t('materials.save')}</button>
    </div>
  </form>;
}
