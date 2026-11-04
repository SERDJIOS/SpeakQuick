import { ArrowLeft, Cookie } from 'lucide-react';
import { Link } from 'react-router-dom';
import { openPrivacySettings } from '../components/privacy/privacyPreferences.js';
import { legalUpdatedAt, siteOperator } from '../config/site.js';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { legalTexts, STORAGE_NAMES } from '../i18n/legal.js';

const OPERATOR_FIELDS = ['legalName', 'idno', 'address', 'city', 'email', 'phone'];

// Политика конфиденциальности и политика cookies — один шаблон документа с разным содержимым.
export function LegalPage({ kind }) {
  const { language, t } = useI18n();
  const texts = legalTexts[language] || legalTexts.en;
  const doc = texts[kind];
  const operatorName = siteOperator.legalName || siteOperator.name;
  const contact = siteOperator.email ? texts.contactEmail.replace('{email}', siteOperator.email) : texts.contactFallback;
  const fill = text => text.replaceAll('{operator}', operatorName).replaceAll('{contact}', contact);
  const updated = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(legalUpdatedAt));

  return (
    <main className="privacy-page legal-page">
      <article className="privacy-page-content">
        <header>
          <Link className="back-link" to="/">SpeakQuick / {doc.title}</Link>
          <nav className="legal-switch" aria-label={t('footer.legal')}>
            <Link to="/privacy" aria-current={kind === 'privacy' ? 'page' : undefined}>{texts.privacy.title}</Link>
            <Link to="/cookies" aria-current={kind === 'cookies' ? 'page' : undefined}>{texts.cookies.title}</Link>
          </nav>
          <h1>{doc.title}</h1>
          <small className="legal-updated">{texts.updated.replace('{date}', updated)}</small>
          <p>{fill(doc.intro)}</p>
        </header>

        {doc.sections.map((section, index) => (
          <section key={section.title} aria-labelledby={`legal-${kind}-${index}`}>
            <h2 id={`legal-${kind}-${index}`}><span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>{section.title}</h2>
            {section.paragraphs?.map(text => <p key={text}>{fill(text)}</p>)}
            {section.items && <ul>{section.items.map(text => <li key={text}>{fill(text)}</li>)}</ul>}
            {section.kind === 'operator' && (
              <dl className="legal-operator">
                <div><dt>{texts.operatorLabels.name}</dt><dd>{siteOperator.name}</dd></div>
                {OPERATOR_FIELDS.filter(field => siteOperator[field]).map(field => (
                  <div key={field}>
                    <dt>{texts.operatorLabels[field]}</dt>
                    <dd>{field === 'email' ? <a href={`mailto:${siteOperator.email}`}>{siteOperator.email}</a>
                      : field === 'city' ? `${siteOperator.city}, ${siteOperator.country}` : siteOperator[field]}</dd>
                  </div>
                ))}
              </dl>
            )}
            {section.kind === 'storage' && (
              <div className="legal-table">
                <table>
                  <thead><tr>{['name', 'place', 'purpose', 'duration'].map(column => <th key={column} scope="col">{texts.storageColumns[column]}</th>)}</tr></thead>
                  <tbody>
                    {texts.storageRows.map(([place, purpose, duration], row) => (
                      <tr key={STORAGE_NAMES[row]}>
                        <td><code>{STORAGE_NAMES[row]}</code></td><td>{place}</td><td>{purpose}</td><td>{duration}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ))}

        <footer>
          <Link className="button secondary" to="/"><ArrowLeft size={17} aria-hidden="true" />{t('route.backHome')}</Link>
          <button className="button secondary" type="button" onClick={openPrivacySettings}><Cookie size={17} aria-hidden="true" />{t('footer.cookieSettings')}</button>
        </footer>
      </article>
    </main>
  );
}
