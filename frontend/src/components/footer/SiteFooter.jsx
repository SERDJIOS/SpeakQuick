import { ArrowRight, ArrowUp } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { siteOperator } from '../../config/site.js';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { useAuth } from '../../store/AuthProvider.jsx';
import { openPrivacySettings } from '../privacy/privacyPreferences.js';
import './site-footer.css';

const COURSE_LANGUAGES = ['english', 'german', 'spanish'];
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
const WORDMARK = 'SPEAKQUICK';

// Общий подвал сайта: навигация, курсы, контакты оператора и ссылки на молдавские юридические документы.
export function SiteFooter() {
  const { t } = useI18n();
  const { user } = useAuth();
  const { pathname } = useLocation();
  const home = pathname === '/' ? '' : '/';
  const studentHref = user?.role === 'student' ? '/student' : '/login?role=student';
  const teacherHref = user && user.role !== 'student' ? '/teacher' : '/login?role=teacher';
  const workspaceHref = !user ? '/register' : user.role === 'student' ? '/student' : '/teacher';

  const toTop = () => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  };

  return (
    <footer className="site-footer">
      <div className="site-footer-grid">
        <section className="site-footer-brand">
          <Link className="site-footer-logo" to="/" aria-label="SpeakQuick">
            <span className="site-footer-mark" aria-hidden="true">SQ</span>
            <span>speak<br />quick</span>
          </Link>
          <p>{t('footer.about')}</p>
        </section>

        <section className="site-footer-nav">
          <div className="site-footer-lists">
            <nav aria-label={t('footer.platformTitle')}>
              <a href={`${home}#platform`}>{t('header.platform')}</a>
              <a href={`${home}#courses`}>{t('footer.courses')}</a>
              <Link to={studentHref}>{t('footer.studentArea')}</Link>
              <Link to={teacherHref}>{t('footer.teacherArea')}</Link>
              <Link to="/login">{t('header.login')}</Link>
            </nav>
            <nav aria-label={t('footer.coursesTitle')}>
              {COURSE_LANGUAGES.map(language => <a key={language} href={`${home}#courses`}>{t('landing.' + language)}</a>)}
              <a href={`${home}#courses`}>{t('footer.packages')}</a>
            </nav>
          </div>
          <ul className="site-footer-levels" aria-label={t('footer.levels')}>
            {LEVELS.map(level => <li key={level}><a href={`${home}#courses`}>{level}</a></li>)}
          </ul>
        </section>

        <section className="site-footer-contact">
          <div className="site-footer-address">
            <h2>{siteOperator.address || siteOperator.city}<br />{siteOperator.country}</h2>
            <button type="button" className="site-footer-top" onClick={toTop} aria-label={t('footer.toTop')} title={t('footer.toTop')}><ArrowUp size={20} /></button>
          </div>
          <div className="site-footer-reach">
            <dl>
              {siteOperator.phone && <div><dt>{t('footer.phone')}</dt><dd><a href={`tel:${siteOperator.phone.replace(/\s+/g, '')}`}>{siteOperator.phone}</a></dd></div>}
              {siteOperator.email && <div><dt>{t('footer.email')}</dt><dd><a href={`mailto:${siteOperator.email}`}>{siteOperator.email}</a></dd></div>}
              <div><dt>{t('footer.format')}</dt><dd>{t('footer.formatValue')}</dd></div>
            </dl>
            <Link className="site-footer-cta" to={workspaceHref}>{t(user ? 'footer.openWorkspace' : 'footer.start')}<ArrowRight size={17} /></Link>
          </div>
        </section>
      </div>

      {/* Крупное имя бренда — декоративное, буквы приподнимаются волной при наведении. */}
      <div className="site-footer-wordmark" aria-hidden="true">
        {Array.from(WORDMARK).map((letter, index) => <span key={index} style={{ '--letter-index': index }}>{letter}</span>)}
      </div>

      <div className="site-footer-bottom">
        <span>{t('footer.rights', { year: new Date().getFullYear() })}</span>
        <nav aria-label={t('footer.legal')}>
          <Link to="/privacy">{t('footer.privacy')}</Link>
          <Link to="/cookies">{t('footer.cookies')}</Link>
          <button type="button" onClick={openPrivacySettings}>{t('footer.cookieSettings')}</button>
        </nav>
        <span>{t('footer.madeIn')}</span>
      </div>
    </footer>
  );
}
