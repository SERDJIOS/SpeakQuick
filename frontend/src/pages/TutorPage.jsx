import { CalendarCheck, ClipboardCheck, PlayCircle, Send, Video } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocalizedHref } from '../i18n/routing.jsx';
import { tutor } from '../config/tutor.js';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { PearlBlob } from '../components/landing/PearlBlob.jsx';
import '../styles/tutor.css';

const HOW = [
  { icon: Video, title: 'tutor.how1Title', copy: 'tutor.how1Copy' },
  { icon: ClipboardCheck, title: 'tutor.how2Title', copy: 'tutor.how2Copy' },
  { icon: CalendarCheck, title: 'tutor.how3Title', copy: 'tutor.how3Copy' },
];

// Число «набегает» от 0 до цели, когда карточка появилась на экране.
// Маленькие числа идут по шагам (1, 2, 3, 4), большие — плавно с замедлением к концу.
function CountUp({ value, duration, format }) {
  const [current, setCurrent] = useState(0);
  const node = useRef(null);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setCurrent(value); return undefined; }
    let frame = 0;
    let start = 0;
    const tick = time => {
      if (!start) start = time;
      const progress = Math.min((time - start) / duration, 1);
      const eased = value <= 10 ? progress : 1 - (1 - progress) ** 3;
      setCurrent(value <= 10 ? Math.min(value, Math.floor(progress * value) + (progress >= 1 ? 0 : 1)) : Math.round(eased * value));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      frame = requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    observer.observe(node.current);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [value, duration]);
  return <span ref={node} className="count-up" aria-hidden="true">{format(current)}</span>;
}

// **текст** в абзаце превращается в зелёное выделение.
function Highlighted({ text }) {
  return text.split(/(\*\*[^*]+\*\*)/).map((part, index) => (
    part.startsWith('**') ? <mark key={index}>{part.slice(2, -2)}</mark> : part
  ));
}

// YouTube показывается через youtube-nocookie, собственный файл — обычным плеером.
function youtubeEmbed(url) {
  const match = /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/.exec(url || '');
  return match ? `https://www.youtube-nocookie.com/embed/${match[1]}?rel=0` : null;
}

export function TutorPage() {
  const { language, t } = useI18n();
  const href = useLocalizedHref();
  const name = tutor.name || t('tutor.eyebrow');
  const lead = tutor.lead[language] || tutor.lead.ru || t('tutor.leadDraft');
  const story = tutor.story[language]?.length ? tutor.story[language] : tutor.story.ru;
  const embed = youtubeEmbed(tutor.video);

  return <main className="tutor-page">
    <section className="tutor-intro" aria-labelledby="tutor-title">
      <figure className={`tutor-photo ${tutor.photo ? '' : 'is-empty'}`}>
        {tutor.photo ? <img src={tutor.photo} alt={name} width="1119" height="1382" /> : <PearlBlob className="tutor-photo-blob" />}
      </figure>
      <div className="tutor-intro-copy">
        <span className="tutor-eyebrow">SpeakQuick / {t('tutor.eyebrow')}</span>
        <h1 id="tutor-title">{name}</h1>
        <p>{lead}</p>
        {tutor.stats.length > 0 && <dl className="tutor-stats">
          {tutor.stats.map(stat => <div key={stat.label}><dt>{t(stat.label)}</dt><dd>
            {stat.count
              ? <><CountUp value={stat.value} duration={stat.duration} format={number => new Intl.NumberFormat(language).format(number)} /><span className="visually-hidden">{new Intl.NumberFormat(language).format(stat.value)}</span></>
              : typeof stat.value === 'number' ? new Intl.NumberFormat(language).format(stat.value) : stat.value}
            {stat.suffix || ''}
          </dd></div>)}
        </dl>}
        {tutor.languages.length > 0 && <ul className="tutor-languages">
          {tutor.languages.map(code => <li key={code}>{t('landing.' + code)}</li>)}
        </ul>}
      </div>
    </section>

    {story.length > 0 && <section className="tutor-story" aria-labelledby="tutor-story-title">
      <h2 id="tutor-story-title">{t('tutor.aboutTitle')}</h2>
      <div>{story.map((paragraph, index) => <p key={index}><Highlighted text={paragraph} /></p>)}</div>
    </section>}

    <section className="tutor-video" aria-labelledby="tutor-video-title">
      <h2 id="tutor-video-title">{t('tutor.videoTitle')}</h2>
      <div className={`tutor-video-frame ${tutor.video ? '' : 'is-empty'}`}>
        {embed
          ? <iframe src={embed} title={t('tutor.videoTitle')} loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
          : tutor.video
            ? <video src={tutor.video} controls preload="metadata" playsInline />
            : <div className="tutor-video-empty"><PlayCircle size={44} strokeWidth={1.4} /><p>{t('tutor.videoSoon')}</p></div>}
      </div>
    </section>


    <section className="tutor-how" aria-labelledby="tutor-how-title">
      <h2 id="tutor-how-title">{t('tutor.howTitle')}</h2>
      <ul>
        {HOW.map(({ icon: Icon, title, copy }) => <li key={title}>
          <Icon size={22} strokeWidth={1.6} aria-hidden="true" />
          <h3>{t(title)}</h3>
          <p>{t(copy)}</p>
        </li>)}
      </ul>
    </section>

    <section className="tutor-cta">
      <h2>{t('tutor.ctaTitle')}</h2>
      <div>
        <Link className="button primary" to="/register">{t('tutor.ctaRegister')}</Link>
        <a className="button tutor-cta-secondary" href={href('/#courses')}>{t('tutor.ctaCourses')}</a>
        {tutor.telegram && <a className="button tutor-cta-secondary tutor-cta-telegram" href={tutor.telegram} target="_blank" rel="noopener noreferrer">
          <Send size={18} strokeWidth={1.8} aria-hidden="true" />
          {t('tutor.ctaTelegram')}
        </a>}
      </div>
    </section>
  </main>;
}
