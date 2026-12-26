import { ArrowUp } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocalizedHref, usePagePath } from '../../i18n/routing.jsx';
import { siteOperator } from '../../config/site.js';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { useAuth } from '../../store/AuthProvider.jsx';
import { openPrivacySettings } from '../privacy/privacyPreferences.js';
import { FooterContactForm } from './FooterContactForm.jsx';
import './site-footer.css';

const WORDMARK = 'SPEAKQUICK';
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
const COURSE_LANGUAGES = ['english', 'german', 'spanish'];
// Сколько держится подсветка после того, как палец отпустил надпись.
const TOUCH_GLOW_MS = 1400;

// На телефонах и планшетах нет наведения: касание пальцем зажигает ту же зелёную волну,
// а буква под пальцем приподнимается сильнее, как под курсором на компьютере.
function useTouchGlow() {
  const [lit, setLit] = useState(false);
  const [activeLetter, setActiveLetter] = useState(null);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const letterAt = event => {
    const element = document.elementFromPoint(event.clientX, event.clientY);
    const index = element?.closest?.('.site-footer-wordmark span')?.style.getPropertyValue('--letter-index');
    return index === undefined || index === '' ? null : Number(index);
  };
  const touch = event => {
    if (event.pointerType === 'mouse') return;
    window.clearTimeout(timer.current);
    setLit(true);
    setActiveLetter(letterAt(event));
  };
  const release = event => {
    if (event.pointerType === 'mouse') return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { setLit(false); setActiveLetter(null); }, TOUCH_GLOW_MS);
  };
  return {
    lit, activeLetter,
    handlers: {
      onPointerDown: touch,
      onPointerMove: event => { if (lit && event.pointerType !== 'mouse') setActiveLetter(letterAt(event)); },
      onPointerUp: release,
      onPointerCancel: release,
    },
  };
}

// Общий подвал сайта: форма вопросов, контакты оператора и ссылки на молдавские юридические документы.
export function SiteFooter() {
  const { t } = useI18n();
  const { user } = useAuth();
  const glow = useTouchGlow();
  const href = useLocalizedHref();
  const home = usePagePath() === '/' ? '' : href('/');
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
        {/* Слева вместо логотипа и списка ссылок — форма вопросов. */}
        <section className="site-footer-ask" id="contact">
          <FooterContactForm />
        </section>

        <section className="site-footer-contact">
          <div className="site-footer-address">
            <h2>{siteOperator.address || siteOperator.city}<br />{siteOperator.country}</h2>
            <button type="button" className="site-footer-top" onClick={toTop} aria-label={t('footer.toTop')} title={t('footer.toTop')}><ArrowUp size={20} /></button>
          </div>
          {/* Навигация: разделы платформы и языки — языки ведут сразу на страницы курсов. */}
          <div className="site-footer-lists">
            <nav aria-label={t('footer.platformTitle')}>
              <a href={`${home}#platform`}>{t('header.platform')}</a>
              <a href={`${home}#courses`}>{t('footer.courses')}</a>
              <Link to={studentHref}>{t('footer.studentArea')}</Link>
              <Link to={teacherHref}>{t('footer.teacherArea')}</Link>
              <Link to="/login">{t('header.login')}</Link>
            </nav>
            <nav aria-label={t('footer.coursesTitle')}>
              {COURSE_LANGUAGES.map(language => <Link key={language} to={`/courses/${language}`}>{t('landing.' + language)}</Link>)}
              <a href={`${home}#courses`}>{t('footer.packages')}</a>
            </nav>
          </div>
          {/* Уровни курсов — кружки ведут к выбору языка на главной. */}
          <ul className="site-footer-levels" aria-label={t('footer.levels')}>
            {LEVELS.map(level => <li key={level}><a href={`${home}#courses`}>{level}</a></li>)}
          </ul>
          <div className="site-footer-reach">
            <dl>
              {siteOperator.phone && <div><dt>{t('footer.phone')}</dt><dd><a href={`tel:${siteOperator.phone.replace(/\s+/g, '')}`}>{siteOperator.phone}</a></dd></div>}
              {siteOperator.email && <div><dt>{t('footer.email')}</dt><dd><a href={`mailto:${siteOperator.email}`}>{siteOperator.email}</a></dd></div>}
              <div><dt>{t('footer.format')}</dt><dd>{t('footer.formatValue')}</dd></div>
            </dl>
            <Link className="site-footer-cta" to={workspaceHref}>{t(user ? 'footer.openWorkspace' : 'footer.start')}</Link>
          </div>
        </section>
      </div>

      {/* Крупное имя бренда — декоративное, буквы приподнимаются волной при наведении. */}
      <div className={`site-footer-wordmark ${glow.lit ? 'is-touched' : ''}`} aria-hidden="true" {...glow.handlers}>
        {Array.from(WORDMARK).map((letter, index) => <span key={index} className={glow.activeLetter === index ? 'is-active' : undefined} style={{ '--letter-index': index }}>{letter}</span>)}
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
