import { useEffect, useRef } from 'react';
import {
  ArrowRight,
  BookOpenCheck,
  GraduationCap,
  MessageSquareText,
  Plus,
  ShieldCheck,
  Video,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { LandingSignalCard } from '../components/landing/LandingSignalCard.jsx';
import { LandingQuoteMarquee } from '../components/landing/LandingQuoteMarquee.jsx';
import { CourseJourney } from '../components/landing/CourseJourney.jsx';
import { usePointerGlow } from '../hooks/usePointerGlow.js';

const learningPhotos = {
  de: {
    src: '/images/sq-stuttgart.jpg',
    source: 'https://commons.wikimedia.org/wiki/File:Innen_Stadtbibliothek_Stuttgart_02.jpg',
    author: 'Pablodbds',
    license: 'CC0 1.0',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    position: '50% 65%',
  },
  es: {
    src: '/images/sq-valencia.jpg',
    source: 'https://commons.wikimedia.org/wiki/File:Hemisf%C3%A8ric,_Valencia.jpg',
    author: 'Bene Riobó',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    position: '50% 55%',
  },
  en: {
    src: '/images/sq-oxford.jpg',
    source: 'https://commons.wikimedia.org/wiki/File:Radcliffe_Camera,_Oxford.jpg',
    author: 'Mike Peel (www.mikepeel.net)',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    position: '50% 0%',
  },
};

const pillarKeys = [
  ['landing.pillarStudentTitle', 'landing.pillarStudentCopy'],
  ['landing.pillarTeacherTitle', 'landing.pillarTeacherCopy'],
  ['landing.pillarHomeworkTitle', 'landing.pillarHomeworkCopy'],
  ['landing.pillarVideoTitle', 'landing.pillarVideoCopy'],
];

const signalKeys = [
  { icon: GraduationCap, label: 'landing.studentLevel', value: 'A2 -> B1' },
  { icon: BookOpenCheck, label: 'landing.lessonsLeft', value: '8 / 12' },
  { icon: Video, label: 'landing.lastRecording', value: 'landing.speaking04' },
  { icon: MessageSquareText, label: 'landing.teacherNotes', value: 'landing.twoNew' },
];


export function LandingPage() {
  // Контентные блоки используют ключи, поэтому вся главная меняет язык одновременно.
  const { t, language } = useI18n();
  const photo = learningPhotos[language] || learningPhotos.en;
  const pageRef = useRef(null);
  const heroRef = usePointerGlow();

  useEffect(() => {
    const page = pageRef.current;
    if (!page || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.intersectionRatio >= 0.2) {
          entry.target.classList.remove('is-offscreen');
          entry.target.classList.add('is-revealed');
        } else if (!entry.isIntersecting) {
          entry.target.classList.remove('is-revealed');
          entry.target.classList.add('is-offscreen');
        }
      });
    }, { threshold: [0, 0.2] });

    page.classList.add('motion-ready');
    page.querySelectorAll('[data-reveal], .landing-hero-content').forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  return (
    <main ref={pageRef} className="landing-page">
      <section ref={heroRef} className="landing-hero pointer-glow" aria-labelledby="landing-title">
        <div className="landing-hero-content">
          <span className="landing-hero-eyebrow">SpeakQuick / {t('landing.platformLabel')}</span>
          <h1 id="landing-title">{t('landing.heroTitle')}</h1>
          <p>{t('landing.heroCopy')}</p>
          <div className="landing-hero-actions">
            <Link className="button button-light" to="/register">
              {t('landing.learnWithTeacher')} <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <a className="landing-hero-secondary" href="#courses">
              {t('landing.exploreCourses')} <ArrowRight size={17} aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      <CourseJourney />

      <section className="learning-overview" aria-label={t('landing.pathsLabel')}>
      <figure className="learning-photo">
        <img
          key={photo.src}
          src={photo.src}
          alt={t('landing.photoAlt')}
          width="1280"
          height="720"
          loading="lazy"
          decoding="async"
          style={{ objectPosition: photo.position }}
        />
        <figcaption>
          <span>{t('landing.photoPlace')}</span>
          <span className="learning-photo-credit">
            <a href={photo.source} target="_blank" rel="noreferrer">{photo.author}</a>
            {' · '}
            <a href={photo.licenseUrl} target="_blank" rel="noreferrer">{photo.license}</a>
            {' · '}{t('landing.photoCrop')}
          </span>
        </figcaption>
      </figure>

      <div className="learning-paths">
        <article className="learning-path learning-path--teacher" data-reveal="right">
          <div className="learning-path-topline">
            <span>02 / {t('landing.pathLabel')}</span>
            <span>{t('landing.availableNow')}</span>
          </div>
          <h2>{t('landing.teacherPathTitle')}</h2>
          <p>{t('landing.teacherPathCopy')}</p>
          <p className="learning-path-detail">{t('landing.teacherPathDetail')}</p>
        </article>
      </div>
      </section>

      <section className="signal-strip" aria-label={t('landing.signalsLabel')}>
        <p className="signal-strip-intro" data-reveal="up">{t('landing.signalsLabel')}</p>
        {signalKeys.map((item, index) => (
          <LandingSignalCard
            key={item.label}
            icon={item.icon}
            label={t(item.label)}
            value={item.value.includes('.') ? t(item.value) : item.value}
            index={index}
          />
        ))}
      </section>

      <section className="platform-section" id="platform">
        <div className="section-heading" data-reveal="left">
          <span>{t('landing.platformMap')}</span>
          <h2>{t('landing.platformTitle')}</h2>
        </div>
        <div className="platform-topics" data-reveal="right">
          {pillarKeys.map(([titleKey, copyKey], index) => (
            <details className="platform-topic" key={titleKey} name="landing-platform" open={index === 0}>
              <summary>
                <span className="platform-topic-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                <span className="platform-topic-title">{t(titleKey)}</span>
                <Plus size={20} strokeWidth={1.5} aria-hidden="true" />
              </summary>
              <p>{t(copyKey)}</p>
            </details>
          ))}
        </div>
      </section>

      <LandingQuoteMarquee />

      <section className="product-preview-section">
        <div className="student-preview-panel" data-reveal="left">
          <div className="preview-header">
            <span>{t('landing.pillarStudentTitle')}</span>
            <strong>{t('landing.today')}</strong>
          </div>
          <div className="preview-body">
            <div className="preview-level">
              <span>{t('landing.levelPath')}</span>
              <strong>A2 -&gt; B1</strong>
              <div><i /></div>
            </div>
            <div className="preview-list">
              <p><span>{t('landing.nextHomework')}</span><strong>{t('landing.travelStory')}</strong></p>
              <p><span>{t('landing.teacherNote')}</span><strong>{t('landing.reviewConditionals')}</strong></p>
              <p><span>{t('landing.recording')}</span><strong>{t('landing.conversation04')}</strong></p>
            </div>
          </div>
        </div>
        <div className="preview-copy" data-reveal="right">
          <span>{t('landing.studentFirst')}</span>
          <h2>{t('landing.previewTitle')}</h2>
          <p>{t('landing.previewCopy')}</p>
          <Link className="inline-action" to="/student">{t('landing.openStudent')} <ArrowRight size={17} /></Link>
        </div>
      </section>


      <section className="teacher-band">
        <div data-reveal="left">
          <span><ShieldCheck size={18} /> {t('workspace.teacher')}</span>
          <h2>{t('landing.teacherTitle')}</h2>
        </div>
        <Link className="button button-dark" to="/teacher" data-reveal="right">{t('landing.openTeacher')} <ArrowRight size={18} /></Link>
      </section>
    </main>
  );
}
