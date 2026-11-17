import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { BookOpen, CalendarDays, Link2, MonitorPlay, Paperclip, Send, UserPlus } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { apiRequest, uploadApiForm } from '../../services/api.js';

export function AddStudentForm({ onSaved }) {
  // Короткая форма подключения ученика использует общий язык кабинета.
  const { t } = useI18n();
  const [error, setError] = useState('');
  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm();
  const submit = async values => {
    setError('');
    try {
      await apiRequest('/workspace/students', { method: 'POST', body: values });
      reset();
      await onSaved();
    } catch (error) { setError(error.message); }
  };
  return <form className="workspace-link-form" onSubmit={handleSubmit(submit)}>
    <label>{t('workspace.studentEmail')}<input type="email" maxLength={254} required {...register('email')} /></label>
    <button className="button secondary" disabled={isSubmitting}><UserPlus size={17} />{t(isSubmitting ? 'workspace.adding' : 'workspace.addStudent')}</button>
    {error && <p className="workspace-error" role="alert">{error}</p>}
  </form>;
}

export function AssignHomeworkForm({ contacts, groups = [], initialRecipient = '', onSaved, onCancel }) {
  // Вся студия задания переводится одним словарём без дублирования разметки.
  const { t } = useI18n();
  const [error, setError] = useState('');
  // Процент загрузки файла; null — пока ничего не отправляется.
  const [progress, setProgress] = useState(null);
  const { register, handleSubmit, formState: { isSubmitting } } = useForm({
    defaultValues: { workType: 'homework', recipient: initialRecipient },
  });
  const submit = async values => {
    setError('');
    try {
      const body = new FormData();
      // Получатель — один ученик или вся группа: «student:<id>» / «group:<id>».
      const [kind, id] = values.recipient.split(':');
      body.append(kind === 'group' ? 'groupId' : 'studentId', id);
      body.append('workType', values.workType);
      body.append('title', values.title);
      body.append('instructions', values.instructions);
      body.append('dueAt', values.dueAt ? new Date(values.dueAt).toISOString() : '');
      body.append('resourceUrl', values.resourceUrl || '');
      body.append('zoomUrl', values.zoomUrl || '');
      if (values.attachment?.[0]) body.append('attachment', values.attachment[0]);

      const result = await uploadApiForm('/workspace/homework', body, setProgress);
      await onSaved(result.id);
    } catch (error) { setError(error.message); }
    finally { setProgress(null); }
  };
  // Вся старая длинная форма заменена компактной студией: бриф слева, доставка справа.
  return <form className="workspace-form assignment-studio" onSubmit={handleSubmit(submit)}>
    <header className="assignment-studio-header">
      <div className="assignment-studio-index"><span>01</span><small>{t('assignment.studio')}</small></div>
      <div><p>{t('assignment.flow')}</p><h2>{t('assignment.build')}</h2></div>
      <BookOpen size={25} aria-hidden="true" />
    </header>

    {/* Крупный переключатель мгновенно задаёт режим работы. */}
    <fieldset className="work-type-selector assignment-mode">
      <legend>{t('assignment.chooseFormat')}</legend>
      <label><input type="radio" value="classwork" {...register('workType')} /><span><b>{t('assignment.class')}</b><strong>{t('workspace.classwork')}</strong><small>{t('assignment.liveLesson')}</small></span></label>
      <label><input type="radio" value="homework" {...register('workType')} /><span><b>{t('assignment.home')}</b><strong>{t('workspace.homework')}</strong><small>{t('assignment.afterLesson')}</small></span></label>
    </fieldset>

    <div className="assignment-studio-grid">
      {/* Главный бриф крупнее технических настроек и остаётся в поле зрения. */}
      <section className="assignment-brief" aria-label={t('assignment.briefLabel')}>
        <span className="assignment-section-number">02 / {t('assignment.brief')}</span>
        <label>{t('assignment.title')}<input required maxLength={160} placeholder={t('assignment.titlePlaceholder')} {...register('title')} /></label>
        <label>{t('assignment.instructions')}<textarea required rows={6} maxLength={10000} placeholder={t('assignment.instructionsPlaceholder')} {...register('instructions')} /></label>
      </section>

      <aside className="assignment-settings">
        <span className="assignment-section-number">03 / {t('assignment.delivery')}</span>
        <div className="assignment-recipient">
          <label>{t('assignment.recipient')}<select required {...register('recipient')}>
            <option value="" disabled>{t('assignment.selectRecipient')}</option>
            <optgroup label={t('people.students')}>{contacts.map(student => <option key={student.id} value={`student:${student.id}`}>{student.name} ({student.email})</option>)}</optgroup>
            {groups.length > 0 && <optgroup label={t('people.groups')}>{groups.map(group => <option key={group.id} value={`group:${group.id}`} disabled={!group.students.length}>{t('assignment.groupOption', { name: group.name, count: group.students.length })}</option>)}</optgroup>}
          </select></label>
          <label><span><CalendarDays size={15} aria-hidden="true" />{t('assignment.deadline')}</span><input type="datetime-local" {...register('dueAt')} /></label>
        </div>

        {/* Материалы занимают три коротких канала вместо длинного вертикального списка. */}
        <section className="workspace-material-fields assignment-materials" aria-labelledby="materials-title">
          <div className="workspace-material-title"><Paperclip size={17} aria-hidden="true" /><h3 id="materials-title">{t('assignment.attachMaterial')}</h3><span>{t('assignment.optional')}</span></div>
          <label><span><Paperclip size={16} aria-hidden="true" /><strong>{t('assignment.file')}</strong><small>≤ 5 GB</small></span><input type="file" {...register('attachment')} /></label>
          <label><span><Link2 size={16} aria-hidden="true" /><strong>{t('assignment.resource')}</strong></span><input type="url" maxLength={2048} placeholder={t('assignment.pasteLink')} {...register('resourceUrl')} /></label>
          <label><span><MonitorPlay size={16} aria-hidden="true" /><strong>{t('assignment.zoom')}</strong></span><input type="url" maxLength={2048} placeholder={t('assignment.pasteRecording')} {...register('zoomUrl')} /></label>
        </section>
      </aside>
    </div>

    {error && <p className="workspace-error" role="alert">{error}</p>}
    {/* Нижняя панель завершает сценарий одним сильным действием. */}
    <footer className="assignment-studio-footer">
      <p><span>04</span> {t('assignment.ready')}</p>
      <div className="workspace-actions"><button type="button" className="button secondary" disabled={isSubmitting} onClick={onCancel}>{t('common.cancel')}</button><button className="button primary assignment-send" disabled={isSubmitting}><span>{t(isSubmitting ? 'assignment.assigning' : 'assignment.send')}{progress !== null && progress < 100 ? ` · ${progress}%` : ''}</span><Send size={18} /></button></div>
    </footer>
  </form>;
}
