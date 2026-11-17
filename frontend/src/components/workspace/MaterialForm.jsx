import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { FolderOpen, Link2, MonitorPlay, Paperclip, Send } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { uploadApiForm } from '../../services/api.js';

// Отправка материала: файл, ссылка или запись урока с комментарием. В отличие от задания —
// без срока, ответа и проверки; у ученика попадает в «Материалы», а не в «Домашнюю работу».
export function MaterialForm({ contacts, groups = [], initialRecipient = '', onSaved, onCancel }) {
  const { t } = useI18n();
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(null);
  const { register, handleSubmit, formState: { isSubmitting } } = useForm({ defaultValues: { recipient: initialRecipient } });

  const submit = async values => {
    setError('');
    if (!values.attachment?.[0] && !values.resourceUrl && !values.zoomUrl) { setError(t('materialForm.needContent')); return; }
    try {
      const body = new FormData();
      const [kind, id] = values.recipient.split(':');
      body.append(kind === 'group' ? 'groupId' : 'studentId', id);
      body.append('title', values.title);
      body.append('note', values.note || '');
      body.append('resourceUrl', values.resourceUrl || '');
      body.append('zoomUrl', values.zoomUrl || '');
      if (values.attachment?.[0]) body.append('attachment', values.attachment[0]);
      await uploadApiForm('/workspace/materials', body, setProgress);
      await onSaved();
    } catch (failure) { setError(failure.message); }
    finally { setProgress(null); }
  };

  return <form className="workspace-form assignment-studio material-studio" onSubmit={handleSubmit(submit)}>
    <header className="assignment-studio-header">
      <div className="assignment-studio-index"><span>01</span><small>{t('materialForm.studio')}</small></div>
      <div><p>{t('materialForm.flow')}</p><h2>{t('materialForm.title')}</h2></div>
      <FolderOpen size={25} aria-hidden="true" />
    </header>
    <div className="assignment-studio-grid">
      <section className="assignment-brief" aria-label={t('materialForm.about')}>
        <span className="assignment-section-number">02 / {t('materialForm.about')}</span>
        <label>{t('materialForm.name')}<input required maxLength={160} placeholder={t('materialForm.namePlaceholder')} {...register('title')} /></label>
        <label>{t('materialForm.note')}<textarea rows={5} maxLength={2000} placeholder={t('materialForm.notePlaceholder')} {...register('note')} /></label>
      </section>
      <aside className="assignment-settings">
        <span className="assignment-section-number">03 / {t('assignment.delivery')}</span>
        <div className="assignment-recipient">
          <label>{t('assignment.recipient')}<select required {...register('recipient')}>
            <option value="" disabled>{t('assignment.selectRecipient')}</option>
            <optgroup label={t('people.students')}>{contacts.map(student => <option key={student.id} value={`student:${student.id}`}>{student.name} ({student.email})</option>)}</optgroup>
            {groups.length > 0 && <optgroup label={t('people.groups')}>{groups.map(group => <option key={group.id} value={`group:${group.id}`} disabled={!group.students.length}>{t('assignment.groupOption', { name: group.name, count: group.students.length })}</option>)}</optgroup>}
          </select></label>
        </div>
        <section className="workspace-material-fields assignment-materials" aria-labelledby="material-content-title">
          <div className="workspace-material-title"><Paperclip size={17} aria-hidden="true" /><h3 id="material-content-title">{t('materialForm.content')}</h3><span>{t('materialForm.atLeastOne')}</span></div>
          <label><span><Paperclip size={16} aria-hidden="true" /><strong>{t('assignment.file')}</strong><small>≤ 5 GB</small></span><input type="file" {...register('attachment')} /></label>
          <label><span><Link2 size={16} aria-hidden="true" /><strong>{t('assignment.resource')}</strong></span><input type="url" maxLength={2048} placeholder={t('assignment.pasteLink')} {...register('resourceUrl')} /></label>
          <label><span><MonitorPlay size={16} aria-hidden="true" /><strong>{t('assignment.zoom')}</strong></span><input type="url" maxLength={2048} placeholder={t('assignment.pasteRecording')} {...register('zoomUrl')} /></label>
        </section>
      </aside>
    </div>
    {error && <p className="workspace-error" role="alert">{error}</p>}
    <footer className="assignment-studio-footer">
      <p><span>04</span> {t('materialForm.ready')}</p>
      <div className="workspace-actions"><button type="button" className="button secondary" disabled={isSubmitting} onClick={onCancel}>{t('common.cancel')}</button><button className="button primary assignment-send" disabled={isSubmitting}><span>{t(isSubmitting ? 'materialForm.sending' : 'materialForm.send')}{progress !== null && progress < 100 ? ` · ${progress}%` : ''}</span><Send size={18} /></button></div>
    </footer>
  </form>;
}
