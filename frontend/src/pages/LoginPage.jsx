import { useState } from 'react';
import { ArrowRight, GraduationCap, BookOpen } from 'lucide-react';
import { PasswordField } from '../components/auth/PasswordField.jsx';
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
      <form className="auth-card" aria-labelledby="auth-title" aria-busy={isSubmitting} onSubmit={handleSubmit(onSubmit)}>
        <Link className="back-link" to="/">SpeakQuick</Link>
        <header className="auth-heading">
          <h1 id="auth-title">{t(searchParams.get('role') === 'teacher' ? 'auth.teacherLogin' : 'auth.studentLogin')}</h1>
          <p>{t(searchParams.get('role') === 'teacher' ? 'auth.teacherIntro' : 'auth.studentIntro')}</p>
        </header>
        <nav className="auth-role-tabs" aria-label={t('auth.accountType')}>
          <Link to="/login?role=student" state={location.state} aria-current={searchParams.get('role') !== 'teacher' ? 'page' : undefined}><GraduationCap size={18} aria-hidden="true" />{t('header.student')}</Link>
          <Link to="/login?role=teacher" state={location.state} aria-current={searchParams.get('role') === 'teacher' ? 'page' : undefined}><BookOpen size={18} aria-hidden="true" />{t('header.teacher')}</Link>
        </nav>
        <div className="auth-field">
          <label htmlFor="auth-email">{t('common.email')}</label>
          <input id="auth-email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false}
            aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'email-error' : undefined}
            {...register('email', { required: t('auth.emailRequired') })} />
          {errors.email && <p id="email-error" className="field-error" role="alert">{errors.email.message}</p>}
        </div>
        <PasswordField autoComplete="current-password" error={errors.password}
          registration={register('password', { required: t('auth.passwordRequired') })} />
        <Link className="auth-recovery" to="/forgot-password">{t('auth.forgot')}</Link>
        {message && <p role="alert" className={`form-message ${messageType}`}>{message}</p>}
        <button className="button primary" disabled={isSubmitting}>{isSubmitting ? t('common.loading') : t('header.login')}<ArrowRight size={18} aria-hidden="true" /></button>
        <p className="auth-footer">{t('auth.noAccount')} <Link to="/register">{t('auth.register')}</Link></p>
      </form>
    </main>
  );
}
