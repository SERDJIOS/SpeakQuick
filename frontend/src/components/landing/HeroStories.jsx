import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from '../../i18n/routing.jsx';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { storyNotes } from './heroNotes.js';
import './hero-stories.css';

// Первый экран: за текстом идут короткие видео-истории, каждая 4,5 секунды, затем плавно сменяется следующей.
// focus — какая часть кадра остаётся видна на узком экране, где видео обрезается по бокам.
// Ролики со стоков Mixkit и Coverr под бесплатной лицензией для коммерческих сайтов, указание автора не требуется.

const STORIES = [
  { id: 'talk', video: 'talk', focus: '80%' },
  { id: 'study', video: 'study', focus: '55%' },
  { id: 'work', video: 'work', focus: '68%' },
  { id: 'homework', video: 'homework', focus: '62%' },
  { id: 'campus', video: 'campus', focus: '50%' },
];
const STORY_MS = 4500;
const videoSrc = (name, small) => `/videos/hero/${name}-${small ? 720 : 1080}.mp4`;

const media = query => typeof window !== 'undefined' && window.matchMedia(query).matches;

export function HeroStories({ eyebrow }) {
  const { t, language } = useI18n();
  const cardRef = useRef(null);
  const videosRef = useRef([]);
  const fillRefs = useRef([]);
  const elapsedRef = useRef(0);
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(true);
  // Без автозапуска при «уменьшить движение» и при экономии трафика: остаются картинки первых кадров.
  const [still] = useState(() => media('(prefers-reduced-motion: reduce)') || Boolean(navigator.connection?.saveData));
  const [small] = useState(() => media('(max-width: 900px)'));
  // Загружаем только текущую и следующую историю, остальные — по мере показа.
  const [loaded, setLoaded] = useState(() => new Set([0, 1]));
  const running = visible && !still;

  const show = useCallback(next => {
    elapsedRef.current = 0;
    const video = videosRef.current[next];
    if (video) video.currentTime = 0;
    setIndex(next);
    setLoaded(previous => new Set([...previous, next, (next + 1) % STORIES.length]));
  }, []);

  // Пройденные вкладки заполнены, текущая растёт от нуля, следующие пустые.
  useEffect(() => {
    fillRefs.current.forEach((fill, i) => {
      if (fill) fill.style.transform = `scaleX(${i < index || (i === index && still) ? 1 : 0})`;
    });
  }, [index, still]);

  // Блок за экраном или вкладка скрыта — истории и видео стоят на паузе.
  useEffect(() => {
    const card = cardRef.current;
    if (!card) return undefined;
    let onScreen = true;
    const update = () => setVisible(onScreen && document.visibilityState === 'visible');
    const observer = 'IntersectionObserver' in window
      ? new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; update(); }, { threshold: 0.15 })
      : null;
    observer?.observe(card);
    document.addEventListener('visibilitychange', update);
    return () => { observer?.disconnect(); document.removeEventListener('visibilitychange', update); };
  }, []);

  // Полоска под вкладкой и переход к следующей истории.
  useEffect(() => {
    if (!running) return undefined;
    let frame = 0;
    let last = performance.now();
    const tick = now => {
      elapsedRef.current += now - last;
      last = now;
      const progress = Math.min(1, elapsedRef.current / STORY_MS);
      const fill = fillRefs.current[index];
      if (fill) fill.style.transform = `scaleX(${progress})`;
      if (progress >= 1) {
        show((index + 1) % STORIES.length);
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [index, running, show]);

  // Текущее видео играет с начала, остальные стоят.
  useEffect(() => {
    videosRef.current.forEach((video, i) => {
      if (!video) return;
      if (i === index && running) {
        video.play().catch(() => {});
      } else {
        video.pause();
      }
    });
  }, [index, running, loaded]);

  const story = STORIES[index];
  const key = name => `hero.story.${story.id}.${name}`;
  const notes = storyNotes(story.id, index, language);

  return (
    <div ref={cardRef} className={`landing-hero-card hero-stories${running ? '' : ' is-paused'}${still ? ' is-still' : ''}`}>
      <div className="hero-stories-media" aria-hidden="true">
        {STORIES.map((item, i) => (
          <video
            key={item.id}
            ref={node => { videosRef.current[i] = node; }}
            className={i === index ? 'is-on' : undefined}
            src={!still && loaded.has(i) ? videoSrc(item.video, small) : undefined}
            poster={`/videos/hero/${item.video}.jpg`}
            style={{ objectPosition: `${item.focus} 50%` }}
            muted
            playsInline
            preload={i === index ? 'auto' : 'metadata'}
          />
        ))}
      </div>

      <div className="landing-hero-content">
        <span className="landing-hero-eyebrow section-index">{eyebrow}</span>
        <h1 id="landing-title">{t('landing.heroTitle')}</h1>
        <p>
          {t('hero.lead')}{' '}
          <span key={index} className="hero-stories-accent">{t(key('accent'))}</span>
        </p>
        <div className="hero-stories-actions">
          <Link className="button primary hero-stories-trial" to="/register?trial=1"><span>{t('landing.trialCta')}</span><span className="hero-stories-discount">−50%</span></Link>
          <a className="button secondary" href="#courses">{t('hero.allCourses')}</a>
        </div>
      </div>

      {/* Плашки каждой истории — на своём языке; в кружке — код языка. */}
      <div key={index} lang={notes.code} className={`hero-stories-notes${story.notesTop ? ' is-top' : ''}`} aria-hidden="true">
        {notes.notes.map(([title, text]) => (
          <div key={title} className="hero-stories-note">
            <span className="hero-stories-check">{notes.code.toUpperCase()}</span>
            <span>
              <b>{title}</b>
              <small>{text}</small>
            </span>
          </div>
        ))}
      </div>

      <div className="hero-stories-tabs" role="group" aria-label={t('hero.storiesLabel')}>
        {STORIES.map((item, i) => (
          <button
            key={item.id}
            type="button"
            className={`hero-stories-tab${i === index ? ' is-on' : ''}`}
            aria-pressed={i === index}
            onClick={() => show(i)}
          >
            <span className="hero-stories-line">
              <i ref={node => { fillRefs.current[i] = node; }} />
            </span>
            <span className="hero-stories-tab-name">{t(`hero.story.${item.id}.tab`)}</span>
          </button>
        ))}
      </div>
      {/* На телефоне названия под полосками не помещаются: там видно только название текущей истории. */}
      <p className="hero-stories-current" aria-hidden="true">{t(key('tab'))}</p>
    </div>
  );
}
