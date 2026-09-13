import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpenCheck,
  GraduationCap,
  MessageSquareText,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Video,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { LanguageOrbitScene } from '../components/landing/LanguageOrbitScene.jsx';
import { useI18n } from '../i18n/I18nProvider.jsx';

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

const moduleKeys = [
  { tag: '01', title: 'landing.learn', copy: 'landing.learnCopy' },
  { tag: '02', title: 'landing.practice', copy: 'landing.practiceCopy' },
  { tag: '03', title: 'landing.review', copy: 'landing.reviewCopy' },
  { tag: '04', title: 'landing.manage', copy: 'landing.manageCopy' },
];

export function LandingPage() {
  // Контентные блоки используют ключи, поэтому вся главная меняет язык одновременно.
  const { t } = useI18n();
  return (
    <main className="landing-page">
      <section className="hero-stage">
        <LanguageOrbitScene />
        <div className="hero-shade" />
        <motion.div
          className="hero-content"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: 'easeOut' }}
        >
          <p className="hero-kicker"><Sparkles size={16} /> {t('landing.platformLabel')}</p>
          <h1>SpeakQuick</h1>
          <p className="hero-lede">{t('landing.heroCopy')}</p>
          <div className="hero-actions">
            <Link className="button button-light" to="/register">{t('auth.createAccount')} <ArrowRight size={18} /></Link>
            <Link className="button button-glass" to="/login"><PlayCircle size={18} /> {t('landing.enterPlatform')}</Link>
          </div>
        </motion.div>
      </section>

      <section className="signal-strip" aria-label={t('landing.signalsLabel')}>
        {signalKeys.map((item) => {
          const Icon = item.icon;
          return (
            <article key={item.label}>
              <Icon size={20} />
              <span>{t(item.label)}</span>
              <strong>{item.value.includes('.') ? t(item.value) : item.value}</strong>
            </article>
          );
        })}
      </section>

      <section className="platform-section" id="platform">
        <div className="section-heading">
          <span>{t('landing.platformMap')}</span>
          <h2>{t('landing.platformTitle')}</h2>
        </div>
        <div className="pillar-grid">
          {pillarKeys.map(([titleKey, copyKey], index) => (
            <motion.article
              className="pillar-card"
              key={titleKey}
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-80px' }}
              transition={{ duration: 0.45, delay: index * 0.05 }}
            >
              <span>{String(index + 1).padStart(2, '0')}</span>
              <h3>{t(titleKey)}</h3>
              <p>{t(copyKey)}</p>
            </motion.article>
          ))}
        </div>
      </section>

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

      <section className="modules-section">
        {moduleKeys.map((module) => (
          <article key={module.title}>
            <span>{module.tag}</span>
            <h3>{t(module.title)}</h3>
            <p>{t(module.copy)}</p>
          </article>
        ))}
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
