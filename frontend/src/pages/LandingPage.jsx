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
  const { t } = useI18n();
  return (
    <main className="landing-page">
      {/* 3D-промо удалено; рабочие разделы начинаются сразу под общим хедером. */}
      <section className="signal-strip" aria-label={t('landing.signalsLabel')}>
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
        <div className="section-heading">
          <span>{t('landing.platformMap')}</span>
          <h2>{t('landing.platformTitle')}</h2>
        </div>
        <div className="platform-topics">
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
        <div className="student-preview-panel">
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
        <div className="preview-copy">
          <span>{t('landing.studentFirst')}</span>
          <h2>{t('landing.previewTitle')}</h2>
          <p>{t('landing.previewCopy')}</p>
          <Link className="inline-action" to="/student">{t('landing.openStudent')} <ArrowRight size={17} /></Link>
        </div>
      </section>


      <section className="teacher-band">
        <div>
          <span><ShieldCheck size={18} /> {t('workspace.teacher')}</span>
          <h2>{t('landing.teacherTitle')}</h2>
        </div>
        <Link className="button button-dark" to="/teacher">{t('landing.openTeacher')} <ArrowRight size={18} /></Link>
      </section>
    </main>
  );
}
