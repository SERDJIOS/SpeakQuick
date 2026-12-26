import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from '../../i18n/routing.jsx';
import { ArrowRight, Check } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { apiRequest } from '../../services/api.js';

// Форма «Любой вопрос — пишите сюда» в подвале. Вопрос уходит преподавателю в кабинет и на почту,
// а «Ответить» в письме пишет автору вопроса. tone: dark — прямо на тёмном подвале, light — белая карточка,
// green — зелёная карточка.
export function FooterContactForm({ tone = 'dark' }) {
  const { t, language } = useI18n();
  const [sentTo, setSentTo] = useState('');
  const [failure, setFailure] = useState('');
  const {
    register, handleSubmit, reset,
    formState: { errors, isSubmitting },
  } = useForm({ mode: 'onBlur', reValidateMode: 'onChange' });

  const onSubmit = async values => {
    setFailure('');
    try {
      await apiRequest('/contact', { method: 'POST', body: { ...values, locale: language } });
      setSentTo(values.email.trim());
      reset();
    } catch (error) {
      setFailure(t(error.status === 429 ? 'contact.tooMany' : 'contact.failed'));
    }
  };

  const field = (name, rules) => ({
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': errors[name] ? `contact-${name}-error` : undefined,
    ...register(name, rules),
  });
  const error = name => errors[name] && <p id={`contact-${name}-error`} className="contact-error" role="alert">{errors[name].message}</p>;

  return (
    <div className={`footer-contact footer-contact--${tone}`}>
      <header className="footer-contact-heading">
        <h2>{t('contact.title')}</h2>
        <p>{t('contact.intro')}</p>
      </header>

      {sentTo ? (
        <div className="footer-contact-sent" role="status">
          <span className="footer-contact-sent-icon" aria-hidden="true"><Check size={22} strokeWidth={2.2} /></span>
          <div>
            <strong>{t('contact.sentTitle')}</strong>
            <p>{t('contact.sentCopy', { email: sentTo })}</p>
          </div>
          <button type="button" className="footer-contact-again" onClick={() => setSentTo('')}>{t('contact.again')}</button>
        </div>
      ) : (
        <form className="footer-contact-form" noValidate onSubmit={handleSubmit(onSubmit)} aria-busy={isSubmitting}>
          <div className="contact-field">
            <label htmlFor="contact-name">{t('contact.name')}</label>
            <input id="contact-name" autoComplete="name" placeholder={t('contact.namePlaceholder')}
              {...field('name', {
                required: t('contact.nameRequired'),
                validate: value => value.trim().length >= 2 || t('contact.nameRequired'),
              })} />
            {error('name')}
          </div>
          <div className="contact-field">
            <label htmlFor="contact-email">{t('contact.email')}</label>
            <input id="contact-email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder={t('contact.emailPlaceholder')}
              {...field('email', {
                required: t('contact.emailRequired'),
                pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: t('contact.emailInvalid') },
              })} />
            {error('email')}
          </div>
          <div className="contact-field contact-field--wide">
            <label htmlFor="contact-message">{t('contact.message')}</label>
            <textarea id="contact-message" rows={4} placeholder={t('contact.messagePlaceholder')}
              {...field('message', {
                required: t('contact.messageRequired'),
                validate: value => value.trim().length > 0 || t('contact.messageRequired'),
                maxLength: { value: 3000, message: t('contact.messageTooLong') },
              })} />
            {error('message')}
          </div>
          {/* Скрытое поле-ловушка для ботов: человек его не видит и не заполняет. */}
          <input className="contact-trap" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" {...register('website')} />
          <p className="footer-contact-consent">
            {t('contact.consent')} <Link to="/privacy">{t('contact.privacy')}</Link>
          </p>
          {failure && <p className="contact-error contact-error--form" role="alert">{failure}</p>}
          <button type="submit" className="footer-contact-submit" disabled={isSubmitting}>
            {isSubmitting ? t('contact.sending') : t('contact.submit')}
            {!isSubmitting && <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />}
          </button>
        </form>
      )}
    </div>
  );
}
