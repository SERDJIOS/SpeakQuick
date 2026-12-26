import { ArrowLeft, CalendarDays, Clock3, Hourglass, Layers, Users } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { Link } from '../i18n/routing.jsx';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { COURSE_FORMATS, COURSE_LANGUAGES, COURSE_PLAN, COURSE_TRACKS } from '../config/courses.js';
import '../styles/courses.css';

// Страница языка: курсы по уровням A1 → A1.1 + A1.2 … C1 → C1.1 + C1.2 с форматом и ценой.
export function CourseLanguagePage() {
  const { language } = useParams();
  const { language: locale, t } = useI18n();
  if (!COURSE_LANGUAGES.includes(language)) {
    return <main className="courses-page"><section className="courses-intro"><h1>{t('route.notFound')}</h1><Link to="/#courses">{t('courses.allLanguages')}</Link></section></main>;
  }
  const money = value => new Intl.NumberFormat(locale, { style: 'currency', currency: COURSE_PLAN.currency, maximumFractionDigits: 0 }).format(value);
  // Шахматный порядок в сетке из трёх колонок: белая / тёмная; на телефоне — просто чередуются.
  const toneFor = index => (Math.floor(index / 3) + (index % 3)) % 2;
  // Формат ступени: общий план + её собственные отличия (например, B1 длиннее).
  const planFor = track => ({ ...COURSE_PLAN, ...track });
  const factsFor = plan => [
    { icon: Layers, value: plan.lessons, label: t('courses.factLessons') },
    { icon: Clock3, value: plan.minutes, label: t('courses.factMinutes') },
    { icon: CalendarDays, value: plan.perWeek, label: t('courses.factPerWeek') },
    { icon: Hourglass, value: plan.months, label: t('courses.factMonths') },
  ].filter(fact => fact.value != null);

  return <main className={`courses-page courses-page--${language}`}>
    <section className="courses-intro" aria-labelledby="courses-title">
      <Link className="courses-back" to="/#courses"><ArrowLeft size={16} aria-hidden="true" />{t('courses.allLanguages')}</Link>
      <span className="courses-eyebrow">SpeakQuick / {t('landing.plannedLevels')}</span>
      <h1 id="courses-title">{t('landing.' + language)}</h1>
      <p>{t('courses.pageIntro', { minutes: COURSE_PLAN.minutes })}</p>
    </section>

    <section className="courses-list" aria-label={t('landing.plannedLevels')}>
      {COURSE_TRACKS.map((track, index) => { const plan = planFor(track); return (
        <article key={track.id} className={`course-track tone-${toneFor(index)}`}>
          <header>
            <span>{String(index + 1).padStart(2, '0')}</span>
            <h2>{track.level} <i aria-hidden="true">→</i> <span className="course-track-parts">{track.from} + {track.to}</span></h2>
            <p>{t(track.goal)}</p>
          </header>
          <dl className="course-track-facts">
            {factsFor(plan).map(({ icon: Icon, value, label }) => <div key={label}>
              <dt><Icon size={16} aria-hidden="true" />{label}</dt>
              <dd>{value}</dd>
            </div>)}
          </dl>
          <footer>
            <div className="course-track-price">
              {plan.pricePerLesson != null
                ? <><strong>{t('courses.perLesson', { price: money(plan.pricePerLesson) })}</strong>
                  {plan.lessons != null && <small>{t('courses.total', { price: money(plan.pricePerLesson * plan.lessons) })}</small>}</>
                : <strong className="is-soon">{t('courses.priceSoon')}</strong>}
            </div>
            {/* Курс с известной ценой оформляется сразу; без цены (B2) — вопрос преподавателю через форму внизу. */}
            {plan.pricePerLesson != null && plan.lessons != null
              ? <Link className="button primary" to={`/register?course=${language}&track=${track.id}`}>{t('courses.enroll')}</Link>
              : <a className="button primary" href="#contact">{t('courses.askTerms')}</a>}
          </footer>
        </article>
      ); })}
      {/* Вдвоём и в группе: та же программа, цена с человека ниже. */}
      {COURSE_FORMATS.map((format, index) => (
        <article key={format.id} className={`course-track course-track--${format.id} tone-${toneFor(COURSE_TRACKS.length + index)}`}>
          <header>
            <span>{String(COURSE_TRACKS.length + index + 1).padStart(2, '0')}</span>
            <h2>{t(format.title)}</h2>
            <p>{t(format.copy)}</p>
          </header>
          <dl className="course-track-facts">
            <div><dt><Users size={16} aria-hidden="true" />{t('courses.factPeople')}</dt><dd>{format.people}</dd></div>
            <div><dt><Clock3 size={16} aria-hidden="true" />{t('courses.factMinutes')}</dt><dd>{COURSE_PLAN.minutes}</dd></div>
          </dl>
          <footer>
            <div className="course-track-price">
              <strong>{money(format.pricePerPerson)}</strong>
              <small>{t('courses.perPersonNote')}</small>
            </div>
            <Link className="button primary" to={`/register?course=${language}&format=${format.id}`}>{t('courses.enroll')}</Link>
          </footer>
        </article>
      ))}
    </section>
  </main>;
}
