import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { UserPlus } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { apiRequest } from '../../services/api.js';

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
