import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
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
      <form className="auth-card" onSubmit={handleSubmit(onSubmit)}>
        <Link className="back-link" to="/">SpeakQuick</Link>
        <h1>{t('auth.newPasswordTitle')}</h1>
        <label>
          {t('auth.newPassword')}
          <input
            type="password"
            {...register('password', {
              required: t('auth.passwordRequired'),
              minLength: {
                value: 8,
                message: t('auth.passwordLength'),
              },
            })}
          />
        </label>
        {errors.password && <p className="field-error">{errors.password.message}</p>}
        <button className="button primary" disabled={isSubmitting}>
          {isSubmitting ? t('auth.saving') : t('auth.savePassword')}
        </button>
        {message && <p className={`form-message ${messageType}`}>{message}</p>}
        <p><Link to="/login">{t('common.backLogin')}</Link></p>
      </form>
    </main>
  );
}
