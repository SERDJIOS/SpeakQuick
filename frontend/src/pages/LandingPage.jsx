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

const pillars = [
  ['Student cockpit', 'Level, lesson balance, homework, materials, and recordings in one private workspace.'],
  ['Teacher command', 'A clear console for groups, student status, comments, tasks, and content delivery.'],
  ['Homework loop', 'Assignments, submissions, corrections, and teacher notes stay attached to the lesson.'],
  ['Video memory', 'Every recording becomes part of a structured archive, not another lost link.'],
];

const signals = [
  { icon: GraduationCap, label: 'Student level', value: 'A2 -&gt; B1' },
  { icon: BookOpenCheck, label: 'Lessons left', value: '8 / 12' },
  { icon: Video, label: 'Last recording', value: 'Speaking 04' },
  { icon: MessageSquareText, label: 'Teacher notes', value: '2 new' },
];

const modules = [
  { tag: '01', title: 'Learn', copy: 'Daily path, lesson schedule, progress, and vocabulary targets.' },
  { tag: '02', title: 'Practice', copy: 'Homework, writing, speaking tasks, files, and teacher corrections.' },
  { tag: '03', title: 'Review', copy: 'Recordings, materials, notes, and weak points after each lesson.' },
  { tag: '04', title: 'Manage', copy: 'Teacher overview for students, tasks, payments, and communication.' },
];

export function LandingPage() {
  return (
    <main className="landing-page">
      <section className="hero-stage">
        <LanguageOrbitScene />
        <div className="hero-shade" />
        <header className="landing-header">
          <Link className="landing-brand" to="/">
            <span>SQ</span>
            SpeakQuick
          </Link>
          <nav aria-label="Main navigation">
            <a href="#platform">Platform</a>
            <Link to="/student">Student</Link>
            <Link to="/teacher">Teacher</Link>
            <Link className="nav-login" to="/login">Log in</Link>
          </nav>
        </header>

        <motion.div
          className="hero-content"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: 'easeOut' }}
        >
          <p className="hero-kicker"><Sparkles size={16} /> Language learning platform</p>
          <h1>SpeakQuick</h1>
          <p className="hero-lede">
            A premium digital classroom for students and teachers: homework, recordings,
            comments, materials, progress, and every next step in one fast cockpit.
          </p>
          <div className="hero-actions">
            <Link className="button button-light" to="/register">Create account <ArrowRight size={18} /></Link>
            <Link className="button button-glass" to="/login"><PlayCircle size={18} /> Enter platform</Link>
          </div>
        </motion.div>
      </section>

      <section className="signal-strip" aria-label="SpeakQuick platform signals">
        {signals.map((item) => {
          const Icon = item.icon;
          return (
            <article key={item.label}>
              <Icon size={20} />
              <span>{item.label}</span>
              <strong>{item.value}</strong>
            </article>
          );
        })}
      </section>

      <section className="platform-section" id="platform">
        <div className="section-heading">
          <span>[ platform map ]</span>
          <h2>Designed like a private language studio, not a folder full of links.</h2>
        </div>
        <div className="pillar-grid">
          {pillars.map(([title, text], index) => (
            <motion.article
              className="pillar-card"
              key={title}
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-80px' }}
              transition={{ duration: 0.45, delay: index * 0.05 }}
            >
              <span>{String(index + 1).padStart(2, '0')}</span>
              <h3>{title}</h3>
              <p>{text}</p>
            </motion.article>
          ))}
        </div>
      </section>

      <section className="product-preview-section">
        <div className="student-preview-panel">
          <div className="preview-header">
            <span>Student cockpit</span>
            <strong>Today</strong>
          </div>
          <div className="preview-body">
            <div className="preview-level">
              <span>Level path</span>
              <strong>A2 -&gt; B1</strong>
              <div><i /></div>
            </div>
            <div className="preview-list">
              <p><span>Next homework</span><strong>Write a travel story</strong></p>
              <p><span>Teacher note</span><strong>Review conditionals</strong></p>
              <p><span>Recording</span><strong>Conversation Week 04</strong></p>
            </div>
          </div>
        </div>
        <div className="preview-copy">
          <span>[ student first ]</span>
          <h2>Everything important appears before the student has to ask.</h2>
          <p>
            SpeakQuick keeps lessons alive after the call: students see what to do,
            teachers see what needs attention, and the whole learning story stays connected.
          </p>
          <Link className="inline-action" to="/student">Open student preview <ArrowRight size={17} /></Link>
        </div>
      </section>

      <section className="modules-section">
        {modules.map((module) => (
          <article key={module.title}>
            <span>{module.tag}</span>
            <h3>{module.title}</h3>
            <p>{module.copy}</p>
          </article>
        ))}
      </section>

      <section className="teacher-band">
        <div>
          <span><ShieldCheck size={18} /> Teacher workspace</span>
          <h2>One view for students, homework, feedback, and recordings.</h2>
        </div>
        <Link className="button button-dark" to="/teacher">Open teacher page <ArrowRight size={18} /></Link>
      </section>
    </main>
  );
}
