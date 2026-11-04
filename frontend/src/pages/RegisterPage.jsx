import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { PasswordField } from '../components/auth/PasswordField.jsx';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { API_BASE_URL } from '../services/api.js';
import { useAuth } from '../store/AuthProvider.jsx';

export function RegisterPage() {
  const navigate = useNavigate();
  const { acceptSession } = useAuth();
  // Переводим и подписи, и сообщения встроенной проверки формы.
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
      const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await response.json();

      if (!response.ok) {
        setMessageType('error');
        setMessage(data.message || t('auth.registrationFailed'));
        return;
      }

      acceptSession(data);
      navigate('/student', { replace: true });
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
          <h1 id="auth-title">{t('auth.createAccount')}</h1>
          <p>{t('auth.registerIntro')}</p>
        </header>
        <div className="auth-field">
          <label htmlFor="auth-name">{t('common.name')}</label>
          <input id="auth-name" autoComplete="name" aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'name-error' : undefined}
            {...register('name', { required: t('auth.nameRequired') })} />
          {errors.name && <p id="name-error" className="field-error" role="alert">{errors.name.message}</p>}
        </div>
        <div className="auth-field">
          <label htmlFor="auth-email">{t('common.email')}</label>
          <input id="auth-email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false}
            aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'email-error' : undefined}
            {...register('email', { required: t('auth.emailRequired') })} />
          {errors.email && <p id="email-error" className="field-error" role="alert">{errors.email.message}</p>}
        </div>
        <PasswordField autoComplete="new-password" hint={t('auth.passwordLength')} error={errors.password}
          registration={register('password', {
            required: t('auth.passwordRequired'),
            minLength: { value: 8, message: t('auth.passwordLength') },
          })} />
        {message && <p role="alert" className={`form-message ${messageType}`}>{message}</p>}
        <button className="button primary" disabled={isSubmitting}>{isSubmitting ? t('auth.creating') : t('auth.createAccount')}<ArrowRight size={18} aria-hidden="true" /></button>
        <p className="auth-footer">{t('auth.haveAccount')} <Link to="/login">{t('header.login')}</Link></p>
      </form>
    </main>
  );
}
