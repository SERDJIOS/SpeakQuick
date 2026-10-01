import { useI18n } from '../../i18n/I18nProvider.jsx';

export function LandingQuoteMarquee() {
  const { language, t } = useI18n();
  const quote = t('landing.quote');

  return (
    <aside className="landing-quote" lang={language}>
      <blockquote className="visually-hidden">{quote}</blockquote>
      <div className="landing-quote-track" aria-hidden="true">
        {[0, 1].map((group) => (
          <div className="landing-quote-group" key={group}>
            {[0, 1].map((copy) => (
              <span className="landing-quote-text" key={copy}>{quote}</span>
            ))}
          </div>
        ))}
      </div>
    </aside>
  );
}
