import { useEffect, useRef } from 'react';
import {
  ArrowRight,
  BookOpenCheck,
  GraduationCap,
  MessageSquareText,
  Plus,
  Video,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { LandingSignalCard } from '../components/landing/LandingSignalCard.jsx';
import { LandingQuoteMarquee } from '../components/landing/LandingQuoteMarquee.jsx';
import { CourseJourney } from '../components/landing/CourseJourney.jsx';
import { WordBlob } from '../components/landing/WordBlob.jsx';
import { ShaderBackground } from '../components/ui/ShaderBackground.jsx';
import { usePointerGlow } from '../hooks/usePointerGlow.js';

const pillarKeys = [
  ['landing.pillarStudentTitle', 'landing.pillarStudentCopy'],
  ['landing.pillarTeacherTitle', 'landing.pillarTeacherCopy'],
  ['landing.pillarHomeworkTitle', 'landing.pillarHomeworkCopy'],
  ['landing.pillarVideoTitle', 'landing.pillarVideoCopy'],
];

// Подписи блоков главной: «NN / Название» по порядку сверху вниз.
const sectionLabel = (number, text) => `${String(number).padStart(2, '0')} / ${text}`;

const signalKeys = [
  { icon: GraduationCap, label: 'landing.studentLevel', value: 'A2 -> B1' },
  { icon: BookOpenCheck, label: 'landing.lessonsLeft', value: '8 / 12' },
  { icon: Video, label: 'landing.lastRecording', value: 'landing.speaking04' },
  { icon: MessageSquareText, label: 'landing.teacherNotes', value: 'landing.twoNew' },
];


export function LandingPage() {
  // Контентные блоки используют ключи, поэтому вся главная меняет язык одновременно.
  const { t } = useI18n();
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
        {/* Один тёмный блок: текст слева, помпон со словом дня справа. */}
        <div className="landing-hero-card">
          <div className="landing-hero-content">
            <span className="landing-hero-eyebrow section-index">{sectionLabel(1, t('landing.platformLabel'))}</span>
            <h1 id="landing-title">{t('landing.heroTitle')}</h1>
            <p>{t('landing.heroCopy')}</p>
          </div>
          <WordBlob />
        </div>
      </section>

      <CourseJourney />

      <section className="learning-overview" aria-label={t('landing.pathsLabel')}>
      <div className="learning-paths">
        <article className="learning-path learning-path--teacher" data-reveal="right">
          <ShaderBackground />
          <div className="learning-path-topline">
            <span className="section-index">{sectionLabel(3, t('landing.pathLabel'))}</span>
            <span>{t('landing.availableNow')}</span>
          </div>
          <div className="trial-offer">
            <div className="trial-offer-copy">
              <h2>{t('landing.trialTitle')}</h2>
              <p>{t('landing.trialCopy')}</p>
              <ul className="trial-offer-points">
                <li>{t('landing.trialPoint1')}</li>
                <li>{t('landing.trialPoint2')}</li>
                <li>{t('landing.trialPoint3')}</li>
              </ul>
              <Link className="trial-offer-cta" to="/register?trial=1">
                {t('landing.trialCta')}
                <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
              </Link>
            </div>
            <p className="trial-offer-discount">
              <strong>−50%</strong>
              <span>{t('landing.trialDiscount')}</span>
            </p>
          </div>
        </article>
      </div>
      </section>

      <section className="signal-strip" aria-label={t('landing.signalsLabel')}>
        <p className="signal-strip-intro section-index" data-reveal="up">{sectionLabel(4, t('landing.signalsLabel'))}</p>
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
          <span className="section-index">{sectionLabel(5, t('landing.platformMap'))}</span>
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
          <span className="section-index">{sectionLabel(6, t('landing.studentFirst'))}</span>
          <h2>{t('landing.previewTitle')}</h2>
          <p>{t('landing.previewCopy')}</p>
          <Link className="trial-offer-cta" to="/student">
            {t('landing.openStudent')}
            <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
          </Link>
        </div>
      </section>


      <section className="teacher-band">
        <div data-reveal="left">
          <span className="section-index">{sectionLabel(7, t('workspace.teacher'))}</span>
          <h2>{t('landing.teacherTitle')}</h2>
        </div>
        <Link className="button button-dark" to="/teacher" data-reveal="right">{t('landing.openTeacher')}</Link>
      </section>
    </main>
  );
}
