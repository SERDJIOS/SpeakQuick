import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { API_BASE_URL } from '../services/api.js';
import { useAuth, workspacePath } from '../store/AuthProvider.jsx';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { acceptSession } = useAuth();
  // Форма, ошибки и роли используют один словарь локализации.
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
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await response.json();

      if (!response.ok) {
        setMessageType('error');
        setMessage(data.message || t('auth.loginFailed'));
        return;
      }

      acceptSession(data);
      const destination = workspacePath(data.user);
      const from = location.state?.from;
      navigate(from === destination || from?.startsWith(`${destination}?`) ? from : destination, { replace: true });
    } catch {
      setMessageType('error');
      setMessage(t('common.backendUnavailable'));
    }
  };

  return (
    <main className="page-shell auth-page">
      <form className="auth-card" onSubmit={handleSubmit(onSubmit)}>
        <Link className="back-link" to="/">SpeakQuick</Link>
        <h1>{t(searchParams.get('role') === 'teacher' ? 'auth.teacherLogin' : 'auth.studentLogin')}</h1>
        <nav className="auth-role-tabs" aria-label={t('auth.accountType')}>
          <Link to="/login?role=student" aria-current={searchParams.get('role') !== 'teacher' ? 'page' : undefined}>{t('header.student')}</Link>
          <Link to="/login?role=teacher" aria-current={searchParams.get('role') === 'teacher' ? 'page' : undefined}>{t('header.teacher')}</Link>
        </nav>
        <label>{t('common.email')}<input type="email" {...register('email', { required: t('auth.emailRequired') })} /></label>
        {errors.email && <p className="field-error">{errors.email.message}</p>}
        <label>{t('common.password')}<input type="password" {...register('password', { required: t('auth.passwordRequired') })} /></label>
        {errors.password && <p className="field-error">{errors.password.message}</p>}
        <button className="button primary" disabled={isSubmitting}>{isSubmitting ? t('common.loading') : t('header.login')}</button>
        {message && <p className={`form-message ${messageType}`}>{message}</p>}
        <p><Link to="/forgot-password">{t('auth.forgot')}</Link></p>
        <p>{t('auth.noAccount')} <Link to="/register">{t('auth.register')}</Link></p>
      </form>
    </main>
  );
}
