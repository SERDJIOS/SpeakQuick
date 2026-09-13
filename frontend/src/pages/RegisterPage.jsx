import { useState } from 'react';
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
      <form className="auth-card" onSubmit={handleSubmit(onSubmit)}>
        <Link className="back-link" to="/">SpeakQuick</Link>
        <h1>{t('auth.registerStudent')}</h1>
        <label>{t('common.name')}<input {...register('name', { required: t('auth.nameRequired') })} /></label>
        {errors.name && <p className="field-error">{errors.name.message}</p>}
        <label>{t('common.email')}<input type="email" {...register('email', { required: t('auth.emailRequired') })} /></label>
        {errors.email && <p className="field-error">{errors.email.message}</p>}
        <label>
          {t('common.password')}
          <input
            type="password"
            {...register('password', {
              required: t('auth.passwordRequired'),
              minLength: { value: 8, message: t('auth.passwordLength') },
            })}
          />
        </label>
        {errors.password && <p className="field-error">{errors.password.message}</p>}
        <button className="button primary" disabled={isSubmitting}>{isSubmitting ? t('auth.creating') : t('auth.createAccount')}</button>
        {message && <p className={`form-message ${messageType}`}>{message}</p>}
        <p>{t('auth.haveAccount')} <Link to="/login">{t('header.login')}</Link></p>
      </form>
    </main>
  );
}
