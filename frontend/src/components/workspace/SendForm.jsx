import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { BookOpenCheck, FolderOpen, Link2, MonitorPlay, Paperclip, Send, X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { uploadApiForm } from '../../services/api.js';
import { uploadErrorMessage } from './FileCard.jsx';

const fileSize = bytes => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

// Одна простая форма для задания (kind="homework") и материала (kind="material"):
// кому, название, текст, вложения — и одна кнопка «Отправить». Без лишних подписей и нумерации.
export function SendForm({ kind, contacts, groups = [], initialRecipient = '', onSaved, onCancel }) {
  const { t } = useI18n();
  const homework = kind === 'homework';
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(null);
  const { register, handleSubmit, watch, setValue, formState: { isSubmitting } } = useForm({
    defaultValues: { recipient: initialRecipient, workType: 'homework' },
  });
  const file = watch('attachment')?.[0];

  const submit = async values => {
    setError('');
    const attachment = values.attachment?.[0];
    // Материал без вложения бессмыслен; у задания вложения необязательны.
    if (!homework && !attachment && !values.resourceUrl && !values.zoomUrl) { setError(t('materialForm.needContent')); return; }
    try {
      const body = new FormData();
      const [type, id] = values.recipient.split(':');
      body.append(type === 'group' ? 'groupId' : 'studentId', id);
      body.append('title', values.title);
      if (homework) {
        body.append('workType', values.workType);
        body.append('instructions', values.text);
        body.append('dueAt', values.dueAt ? new Date(values.dueAt).toISOString() : '');
      } else {
        body.append('note', values.text || '');
      }
      body.append('resourceUrl', values.resourceUrl || '');
      body.append('zoomUrl', values.zoomUrl || '');
      if (attachment) body.append('attachment', attachment);
      const result = await uploadApiForm(homework ? '/workspace/homework' : '/workspace/materials', body, setProgress);
      await onSaved(result?.id);
    } catch (failure) { setError(uploadErrorMessage(failure, t)); }
    finally { setProgress(null); }
  };

  const Icon = homework ? BookOpenCheck : FolderOpen;
  const sending = isSubmitting && progress !== null && progress < 100 ? ` · ${progress}%` : '';
  return <form className="send-sheet" onSubmit={handleSubmit(submit)} noValidate={false}>
    <header className="send-sheet-head">
      <span className="nt-icon" aria-hidden="true"><Icon size={19} /></span>
      <h2>{t(homework ? 'send.homeworkTitle' : 'materialForm.title')}</h2>
      <button type="button" className="workspace-panel-close" onClick={onCancel} aria-label={t('common.close')}><X size={22} /></button>
    </header>

    <div className="send-sheet-body">
      {homework && <div className="hw-filters send-type" role="radiogroup" aria-label={t('assignment.chooseFormat')}>
        {['homework', 'classwork'].map(value => <label key={value} className="hw-filter">
          <input type="radio" value={value} {...register('workType')} />{t(value === 'homework' ? 'workspace.homework' : 'workspace.classwork')}
        </label>)}
      </div>}

      <div className={homework ? 'send-row' : undefined}>
      <label className="send-field"><span>{t('assignment.recipient')}</span>
        <select required {...register('recipient')}>
          <option value="" disabled>{t('assignment.selectRecipient')}</option>
          <optgroup label={t('people.students')}>{contacts.map(student => <option key={student.id} value={`student:${student.id}`}>{student.name}</option>)}</optgroup>
          {groups.length > 0 && <optgroup label={t('people.groups')}>{groups.map(group => <option key={group.id} value={`group:${group.id}`} disabled={!group.students.length}>{t('assignment.groupOption', { name: group.name, count: group.students.length })}</option>)}</optgroup>}
        </select>
      </label>
      {homework && <label className="send-field"><span>{t('assignment.deadline')}<small>{t('assignment.optional')}</small></span>
        <input type="datetime-local" {...register('dueAt')} />
      </label>}
      </div>
      <label className="send-field"><span>{t(homework ? 'assignment.title' : 'materialForm.name')}</span>
        <input required maxLength={160} placeholder={t(homework ? 'assignment.titlePlaceholder' : 'materialForm.namePlaceholder')} {...register('title')} />
      </label>
      <label className="send-field"><span>{t(homework ? 'send.task' : 'materialForm.note')}</span>
        <textarea required={homework} rows={4} maxLength={homework ? 10000 : 2000} placeholder={t(homework ? 'assignment.instructionsPlaceholder' : 'materialForm.notePlaceholder')} {...register('text')} />
      </label>

      <fieldset className="send-attach">
        <legend>{t('send.attach')}{homework && <small>{t('assignment.optional')}</small>}</legend>
        <div className="send-attach-grid">
          <div className={`send-attach-card ${file ? 'is-filled' : ''}`}>
            <span className="send-attach-label"><Paperclip size={16} aria-hidden="true" />{t('assignment.file')}</span>
            {file
              ? <span className="send-file"><span>{file.name}</span><small>{fileSize(file.size)}</small>
                <button type="button" onClick={() => setValue('attachment', null)} aria-label={t('send.removeFile')}><X size={15} /></button></span>
              : <label className="send-file-pick">{t('send.chooseFile')}<input type="file" {...register('attachment')} /></label>}
          </div>
          <label className="send-attach-card">
            <span className="send-attach-label"><Link2 size={16} aria-hidden="true" />{t('send.link')}</span>
            <input type="url" maxLength={2048} placeholder="https://" {...register('resourceUrl')} />
          </label>
          <label className="send-attach-card">
            <span className="send-attach-label"><MonitorPlay size={16} aria-hidden="true" />{t('send.zoom')}</span>
            <input type="url" maxLength={2048} placeholder="https://zoom.us/rec/…" {...register('zoomUrl')} />
          </label>
        </div>
      </fieldset>
    </div>

    <footer className="send-sheet-foot">
      {error && <p className="workspace-error" role="alert">{error}</p>}
      <div className="send-sheet-actions">
        <button type="button" className="button secondary" disabled={isSubmitting} onClick={onCancel}>{t('common.cancel')}</button>
        <button className="button primary hw-create" disabled={isSubmitting}>
          <Send size={18} aria-hidden="true" />{t(isSubmitting ? (homework ? 'assignment.assigning' : 'materialForm.sending') : (homework ? 'assignment.send' : 'materialForm.send'))}{sending}
        </button>
      </div>
    </footer>
  </form>;
}
