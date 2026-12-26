import { ArrowRight } from 'lucide-react';
import { Link } from '../../i18n/routing.jsx';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { COURSE_LANGUAGES, COURSE_PLAN, COURSE_TRACKS } from '../../config/courses.js';
import './course-journey.css';

const CODES = { english: 'EN', german: 'DE', spanish: 'ES' };

// Три языка на главной; клик по карточке открывает страницу с курсами этого языка.
export function CourseJourney() {
  const { language: locale, t } = useI18n();
  const price = new Intl.NumberFormat(locale, { style: 'currency', currency: COURSE_PLAN.currency, maximumFractionDigits: 0 }).format(COURSE_PLAN.pricePerLesson);
  const range = `${COURSE_TRACKS[0].level} – ${COURSE_TRACKS[COURSE_TRACKS.length - 1].level}`;

  return (
    <section className="course-journey" id="courses" aria-labelledby="course-journey-title">
      <header className="course-journey-heading">
        <div>
          <span className="course-journey-eyebrow section-index">02 / {t('landing.plannedLevels')}</span>
          <h2 id="course-journey-title">{t('courses.languagesTitle')}</h2>
          <p>{t('courses.intro')}</p>
        </div>
      </header>
      <div className="course-languages">
        {COURSE_LANGUAGES.map((language, index) => (
          <Link key={language} to={`/courses/${language}`} className={`course-language course-preview--${language}`}>
            <div className="course-language-meta">
              <span>{String(index + 1).padStart(2, '0')}</span>
              <span>{range}</span>
            </div>
            <strong className="course-language-code" aria-hidden="true">{CODES[language]}</strong>
            <h3>{t('landing.' + language)}</h3>
            <p>{t('courses.formatShort', { lessons: t(`balance.lessons.${new Intl.PluralRules(locale).select(COURSE_TRACKS[0].lessons)}`, { count: COURSE_TRACKS[0].lessons }), minutes: COURSE_PLAN.minutes })}</p>
            <div className="course-language-footer">
              <span><small>{t('courses.from')}</small><b>{t('courses.perLesson', { price })}</b></span>
              <span className="course-language-open">{t('courses.openLanguage')}<ArrowRight size={18} aria-hidden="true" /></span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
