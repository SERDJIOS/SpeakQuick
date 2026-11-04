import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { ArrowRight } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { PasswordField } from '../components/auth/PasswordField.jsx';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { API_BASE_URL } from '../services/api.js';

export function ResetPasswordPage({ token }) {
  const navigate = useNavigate();
  // Состояния сброса пароля следуют общему языку интерфейса.
  const { t } = useI18n();
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('info');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm();

  const onSubmit = async (values) => {
    setMessage('');
    setMessageType('info');

    try {
      const response = await fetch(`${API_BASE_URL}/auth/reset-password/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await response.json();

      if (!response.ok) {
        setMessageType('error');
        setMessage(data.message || t('auth.resetFailed'));
        return;
      }

      setMessageType('success');
      setMessage(t('auth.passwordUpdated'));
      setTimeout(() => navigate('/login'), 1200);
    } catch {
      setMessageType('error');
      setMessage(t('common.backendUnavailable'));
    }
  };

  return (
    <main className="page-shell auth-page">
      <form className="auth-card" aria-labelledby="auth-title" aria-busy={isSubmitting} onSubmit={handleSubmit(onSubmit)}>
        <Link className="back-link" to="/">SpeakQuick</Link>
        <header className="auth-heading">
          <h1 id="auth-title">{t('auth.newPasswordTitle')}</h1>
        </header>
        <PasswordField label={t('auth.newPassword')} autoComplete="new-password" hint={t('auth.passwordLength')} error={errors.password}
          registration={register('password', {
            required: t('auth.passwordRequired'),
            minLength: { value: 8, message: t('auth.passwordLength') },
          })} />
        {message && <p role="alert" className={`form-message ${messageType}`}>{message}</p>}
        <button className="button primary" disabled={isSubmitting}>
          {isSubmitting ? t('auth.saving') : t('auth.savePassword')}<ArrowRight size={18} aria-hidden="true" />
        </button>
        <p className="auth-footer"><Link to="/login">{t('common.backLogin')}</Link></p>
      </form>
    </main>
  );
}
