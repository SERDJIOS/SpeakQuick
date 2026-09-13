import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { API_BASE_URL } from '../services/api.js';

export function ForgotPasswordPage() {
  // Текст результата остаётся на выбранном пользователем языке.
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
      const response = await fetch(`${API_BASE_URL}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await response.json();

      if (!response.ok) {
        setMessageType('error');
        setMessage(data.message || t('auth.resetEmailFailed'));
        return;
      }

      setMessageType('success');
      setMessage(t('auth.checkEmail'));
    } catch {
      setMessageType('error');
      setMessage(t('common.backendUnavailable'));
    }
  };

  return (
    <main className="page-shell auth-page">
      <form className="auth-card" onSubmit={handleSubmit(onSubmit)}>
        <Link className="back-link" to="/">SpeakQuick</Link>
        <h1>{t('auth.resetTitle')}</h1>
        <p>{t('auth.resetIntro')}</p>
        <label>
          {t('common.email')}
          <input type="email" {...register('email', { required: t('auth.emailRequired') })} />
        </label>
        {errors.email && <p className="field-error">{errors.email.message}</p>}
        <button className="button primary" disabled={isSubmitting}>
          {isSubmitting ? t('auth.sending') : t('auth.sendReset')}
        </button>
        {message && <p className={`form-message ${messageType}`}>{message}</p>}
        <p><Link to="/login">{t('common.backLogin')}</Link></p>
      </form>
    </main>
  );
}
