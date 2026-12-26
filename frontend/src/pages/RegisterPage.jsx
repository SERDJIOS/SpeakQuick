import { useState } from 'react';
import { PasswordField } from '../components/auth/PasswordField.jsx';
import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router-dom';
import { Link, useNavigate } from '../i18n/routing.jsx';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { API_BASE_URL, apiRequest } from '../services/api.js';
import { useAuth } from '../store/AuthProvider.jsx';
import { findSiteCourse } from '../config/courses.js';

const TRIAL_LANGUAGES = ['english', 'german', 'spanish'];

// Выбор языка для пробного урока — три кнопки, как переключатель роли на входе.
function TrialLanguagePicker({ registration, error }) {
  const { t } = useI18n();
  return (
    <fieldset className="auth-field auth-trial-languages" aria-invalid={Boolean(error)} aria-describedby={error ? 'trial-language-error' : undefined}>
      <legend>{t('auth.trialLanguage')}</legend>
      <div className="auth-role-tabs auth-language-tabs">
        {TRIAL_LANGUAGES.map(language => (
          <label key={language}>
            <input type="radio" value={language} {...registration} />
            <span>{t(`landing.${language}`)}</span>
          </label>
        ))}
      </div>
      {error && <p id="trial-language-error" className="field-error" role="alert">{error.message}</p>}
    </fieldset>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { acceptSession, user } = useAuth();
  // Переводим и подписи, и сообщения встроенной проверки формы.
  const { t, language: locale } = useI18n();
  // Кнопка «Записаться на пробное» ведёт сюда с ?trial=1: вместе с аккаунтом создаётся пробный урок.
  const trial = searchParams.get('trial') === '1';
  // «Записаться» на странице курса ведёт сюда с ?course=german&track=a1 (или &format=pair).
  const course = trial ? null : findSiteCourse(searchParams.get('course'), { track: searchParams.get('track'), format: searchParams.get('format') });
  // Уже вошедшему ученику не нужен второй аккаунт — он просто подтверждает запись.
  const existingStudent = (trial || course) && user?.role === 'student';
  const { language: courseLanguage, track, format } = course || {};
  const courseRequest = course && { language: courseLanguage, ...(track ? { track } : { format }) };
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('info');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm();
  // Язык обязателен только в записи на пробный урок.
  const languageField = trial ? register('language', { required: t('auth.trialLanguageRequired') }) : null;

  const onSubmit = async (values) => {
    setMessage('');
    setMessageType('info');

    if (existingStudent) {
      try {
        await apiRequest(course ? '/workspace/purchases' : '/workspace/trial', {
          method: 'POST', body: course ? { ...courseRequest, locale } : { language: values.language, locale },
        });
        navigate('/student', { replace: true });
      } catch (error) {
        setMessageType('error');
        setMessage(error.message);
      }
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(trial ? { ...values, trial: true, locale } : course ? { ...values, course: courseRequest, locale } : { ...values, locale }),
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

  const money = value => new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(value);
  const courseName = course && `${t('landing.' + course.language)} ${course.range || '· ' + t(course.title)}`;
  const title = trial ? t('auth.trialTitle') : course ? t('auth.courseTitle') : t('auth.createAccount');
  const intro = course
    ? t(existingStudent ? 'auth.courseExistingIntro' : 'auth.courseIntro', { name: user?.name })
    : existingStudent ? t('auth.trialExistingIntro', { name: user.name }) : trial ? t('auth.trialIntro') : t('auth.registerIntro');
  const submitLabel = trial ? t('auth.trialSubmit') : course ? t('courses.enroll') : t('auth.createAccount');

  return (
    <main className="page-shell auth-page">
      <form className="auth-card" aria-labelledby="auth-title" aria-busy={isSubmitting} onSubmit={handleSubmit(onSubmit)}>
        <Link className="back-link" to="/">SpeakQuick</Link>
        <header className="auth-heading">
          {trial && <span className="auth-trial-badge">−50%</span>}
          <h1 id="auth-title">{title}</h1>
          <p>{intro}</p>
        </header>
        {/* Что именно оформляется: курс, число уроков и цена (окончательную цену задаёт сервер). */}
        {course && <div className="auth-course-summary">
          <strong>{courseName}</strong>
          <span>{t('auth.courseSummary', { lessons: course.lessons, price: money(course.price) })}</span>
        </div>}
        {trial && <TrialLanguagePicker registration={languageField} error={errors.language} />}
        {!existingStudent && <>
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
        </>}
        {message && <p role="alert" className={`form-message ${messageType}`}>{message}</p>}
        <button className="button primary" disabled={isSubmitting}>{isSubmitting ? t('auth.creating') : submitLabel}</button>
        {!existingStudent && <p className="auth-footer">{t('auth.haveAccount')} <Link to="/login">{t('header.login')}</Link></p>}
      </form>
    </main>
  );
}
