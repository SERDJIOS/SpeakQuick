import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/I18nProvider.jsx';

export function PrivacyPage() {
  // Юридический текст переведён вместе с остальным интерфейсом и не дублирует страницу.
  const { t } = useI18n();
  return (
    <main className="privacy-page">
      <div className="privacy-page-content">
        <header>
          <Link className="landing-brand dark" to="/"><span>SQ</span>SpeakQuick</Link>
          <h1>{t('privacy.pageTitle')}</h1>
          <p>{t('privacy.pageIntro')}</p>
        </header>
        <section>
          <h2>{t('privacy.deviceTitle')}</h2>
          <dl>
            <dt>{t('privacy.sessionTitle')}</dt>
            <dd>{t('privacy.sessionCopy')}</dd>
            <dt>{t('privacy.choiceTitle')}</dt>
            <dd>{t('privacy.choiceCopy')}</dd>
            <dt>{t('privacy.optional')}</dt>
            <dd>{t('privacy.optionalCopy')}</dd>
          </dl>
        </section>
        <section>
          <h2>{t('privacy.accountTitle')}</h2>
          <p>{t('privacy.accountCopyOne')}</p>
          <p>{t('privacy.accountCopyTwo')}</p>
        </section>
        <section>
          <h2>{t('privacy.emailTitle')}</h2>
          <p>{t('privacy.emailCopy')}</p>
        </section>
        <section><Link className="button secondary" to="/"><ArrowLeft size={17} aria-hidden="true" />{t('route.backHome')}</Link></section>
      </div>
    </main>
  );
}
