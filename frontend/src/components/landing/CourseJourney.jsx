import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { BUNDLED_CATALOG, CoursePurchase, loadCatalog } from './CoursePurchase.jsx';
import './course-journey.css';

const levels = ['A1', 'A2', 'B1', 'B2', 'C1'];
const languages = ['english', 'german', 'spanish'];
// Порядок карточек задаётся здесь, тарифы и цены — общим с сервером каталогом.
const courses = levels.flatMap(level => languages.map(language => ({ level, language })));
const clamp = (value, max) => Math.max(0, Math.min(max, value));

export function CourseJourney() {
  const { language: locale, t } = useI18n();
  const root = useRef(null);
  const stage = useRef(null);
  const track = useRef(null);
  const progress = useRef(null);
  const geometry = useRef({ pinned: false, distance: 0, top: 96 });
  const [bounds, setBounds] = useState({ start: true, end: false });
  const [catalog, setCatalog] = useState(BUNDLED_CATALOG);
  const [buying, setBuying] = useState(null);
  const offerFor = course => catalog?.courses.find(item => item.language === course.language && item.level === course.level);
  const money = (value, currency) => new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(value);

  // Свежий каталог с сервера подменяет встроенный, когда сервер ответит.
  useEffect(() => {
    const controller = new AbortController();
    loadCatalog(controller.signal).then(setCatalog).catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const section = root.current;
    const viewport = track.current;
    const panel = stage.current;
    const desktop = window.matchMedia('(min-width: 1024px) and (hover: hover) and (pointer: fine)');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let disposed = false;

    const updateProgress = () => {
      const distance = geometry.current.distance;
      const x = viewport.scrollLeft;
      if (progress.current) progress.current.value = distance ? x / distance : 0;
      const next = { start: x < 2, end: x >= distance - 2 };
      setBounds(previous => previous.start === next.start && previous.end === next.end ? previous : next);
    };

    const paint = () => {
      frame = 0;
      const { pinned, distance, top } = geometry.current;
      if (pinned) {
        const x = clamp(top - section.getBoundingClientRect().top, distance);
        viewport.scrollLeft = x;
      }
      updateProgress();
    };
    const requestPaint = () => {
      if (!frame) frame = window.requestAnimationFrame(paint);
    };
    const measure = () => {
      if (disposed) return;
      const distance = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
      const top = parseFloat(getComputedStyle(section).getPropertyValue('--journey-top')) || 96;
      // Short windows, touch devices and reduced motion retain native horizontal scrolling.
      const pinned = desktop.matches && !reduced.matches && distance > 0 &&
        panel.offsetHeight + top + 24 <= window.innerHeight;
      geometry.current = { pinned, distance, top };
      section.classList.toggle('is-pinned', pinned);
      section.style.height = pinned ? panel.offsetHeight + distance + 'px' : '';
      requestPaint();
    };
    const resize = new ResizeObserver(measure);
    resize.observe(panel);
    resize.observe(viewport);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', requestPaint, { passive: true });
    viewport.addEventListener('scroll', updateProgress, { passive: true });
    desktop.addEventListener('change', measure);
    reduced.addEventListener('change', measure);
    document.fonts.ready.then(measure);
    measure();

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', requestPaint);
      viewport.removeEventListener('scroll', updateProgress);
      desktop.removeEventListener('change', measure);
      reduced.removeEventListener('change', measure);
      section.classList.remove('is-pinned');
      section.style.height = '';
    };
  }, []);

  const move = direction => {
    const viewport = track.current;
    const { pinned, distance, top } = geometry.current;
    const step = viewport.firstElementChild.getBoundingClientRect().width +
      parseFloat(getComputedStyle(viewport).columnGap);
    const target = direction === 'first' ? 0 : direction === 'last' ? distance :
      clamp(viewport.scrollLeft + direction * step, distance);
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    if (pinned) {
      window.scrollTo({ top: window.scrollY + root.current.getBoundingClientRect().top - top + target, behavior });
    } else {
      viewport.scrollTo({ left: target, behavior });
    }
  };

  return (
    <section className="course-journey" id="courses" ref={root} aria-labelledby="course-journey-title">
      <div className="course-journey-stage" ref={stage}>
        <header className="course-journey-heading">
          <div>
            <span className="course-journey-eyebrow">{t('landing.plannedLevels')} / A1 – C1</span>
            <h2 id="course-journey-title">{t('landing.coursesTitle')}</h2>
            <p>{t('courses.intro')}</p>
          </div>
          <div className="course-journey-controls">
            <button type="button" onClick={() => move(-1)} disabled={bounds.start}
              aria-label={t('courses.previous')} title={t('courses.previous')} aria-controls="course-track">
              <ArrowLeft size={21} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => move(1)} disabled={bounds.end}
              aria-label={t('courses.next')} title={t('courses.next')} aria-controls="course-track">
              <ArrowRight size={21} aria-hidden="true" />
            </button>
          </div>
        </header>
        <div className="course-journey-track" id="course-track" ref={track} tabIndex={0}
          role="region" aria-label={t('landing.coursesTitle')}
          onKeyDown={event => {
            const keys = { ArrowLeft: -1, ArrowRight: 1, Home: 'first', End: 'last' };
            if (event.target === event.currentTarget && keys[event.key] !== undefined) {
              event.preventDefault();
              move(keys[event.key]);
            }
          }}>
          {courses.map((course, index) => {
            const offer = offerFor(course);
            return (
              <article className={'course-preview course-preview--' + course.language + (offer ? ' is-buyable' : '')}
                key={course.language + course.level} onClick={offer ? () => setBuying(offer) : undefined}>
                <div className="course-preview-meta">
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <span>{offer ? t('courses.plansRange', { list: offer.plans.map(plan => plan.lessons).join(' · ') }) : t('landing.comingSoon')}</span>
                </div>
                <div className="course-preview-level" aria-hidden="true">
                  <span>{course.level}</span><BookOpen size={28} strokeWidth={1.5} />
                </div>
                <h3>{t('landing.' + course.language)} <span>{course.level}</span></h3>
                <p>{t('courses.goal' + course.level)}</p>
                <div className="course-preview-footer">
                  {offer
                    ? <button type="button" className="course-preview-buy" onClick={event => { event.stopPropagation(); setBuying(offer); }}
                      aria-label={t('courses.buyFor', { course: `${t('landing.' + course.language)} ${course.level}` })}>
                      <span><small>{t('courses.from')}</small><strong>{money(offer.plans[0].price, offer.plans[0].currency)}</strong></span>
                      <span>{t('courses.choosePackage')}</span><ArrowRight size={18} aria-hidden="true" />
                    </button>
                    : t('courses.pending')}
                </div>
              </article>
            );
          })}
        </div>
        <progress ref={progress} className="course-journey-progress" max="1" value="0"
          aria-label={t('courses.progress')} />
      </div>
      {buying && <CoursePurchase course={buying} onClose={() => setBuying(null)} />}
    </section>
  );
}
