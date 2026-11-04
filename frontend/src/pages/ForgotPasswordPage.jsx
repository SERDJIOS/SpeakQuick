import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { ArrowRight } from 'lucide-react';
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
      <form className="auth-card" aria-labelledby="auth-title" aria-busy={isSubmitting} onSubmit={handleSubmit(onSubmit)}>
        <Link className="back-link" to="/">SpeakQuick</Link>
        <header className="auth-heading">
          <h1 id="auth-title">{t('auth.resetTitle')}</h1>
          <p>{t('auth.resetIntro')}</p>
        </header>
        <div className="auth-field">
          <label htmlFor="auth-email">{t('common.email')}</label>
          <input id="auth-email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false}
            aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'email-error' : undefined}
            {...register('email', { required: t('auth.emailRequired') })} />
          {errors.email && <p id="email-error" className="field-error" role="alert">{errors.email.message}</p>}
        </div>
        {message && <p role="alert" className={`form-message ${messageType}`}>{message}</p>}
        <button className="button primary" disabled={isSubmitting}>
          {isSubmitting ? t('auth.sending') : t('auth.sendReset')}<ArrowRight size={18} aria-hidden="true" />
        </button>
        <p className="auth-footer"><Link to="/login">{t('common.backLogin')}</Link></p>
      </form>
    </main>
  );
}
