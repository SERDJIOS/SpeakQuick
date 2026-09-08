import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { SkipForward } from 'lucide-react';
import './student-entry.css';

const EarthScene = lazy(() => import('./EarthScene.jsx'));
const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const greetings = [
  { word: 'Hola', language: 'es', left: '43%', top: '42%', color: '#efffd6' },
  { word: 'Guten Tag', language: 'de', left: '57%', top: '46%', color: '#fff1e9' },
  { word: 'Hello', language: 'en', left: '46%', top: '59%', color: '#e4f5ff' },
  { word: '\u041f\u0440\u0438\u0432\u0435\u0442', language: 'ru', left: '55%', top: '38%', color: '#f0eaff' },
];
const GREETING_DURATION_MS = 1250;
const ENTRY_DURATION_MS = GREETING_DURATION_MS * greetings.length;

export function StudentEntryTransition({ children }) {
  const reducedMotion = useReducedMotion();
  const [progress, setProgress] = useState(0);
  const [closing, setClosing] = useState(prefersReducedMotion);
  const [revealed, setRevealed] = useState(prefersReducedMotion);
  const [earthReady, setEarthReady] = useState(false);
  const [greetingIndex, setGreetingIndex] = useState(0);
  const dashboard = useRef(null);
  const onEarthReady = useCallback(() => setEarthReady(true), []);
  const greeting = greetings[greetingIndex];

  useEffect(() => {
    if (reducedMotion) {
      setClosing(true);
      setRevealed(true);
      return;
    }
    if (closing) return;

    // This counter times the entrance animation, not a network download.
    const startedAt = performance.now();
    let frame;
    let hold;
    const tick = (now) => {
      const elapsedMs = Math.max(0, now - startedAt);
      const elapsed = Math.min(elapsedMs / ENTRY_DURATION_MS, 1);
      setProgress(Math.floor((1 - Math.pow(1 - elapsed, 1.5)) * 100));
      setGreetingIndex(Math.min(Math.floor(elapsedMs / GREETING_DURATION_MS), greetings.length - 1));
      if (elapsed < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        hold = window.setTimeout(() => setClosing(true), 180);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(hold);
    };
  }, [closing, reducedMotion]);

  useEffect(() => {
    if (revealed) {
      dashboard.current?.focus({ preventScroll: true });
      return;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.scrollTo({ top: 0, behavior: 'instant' });
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [revealed]);

  return (
    <>
      <div
        ref={dashboard}
        className="entry-dashboard"
        data-visible={closing}
        tabIndex={-1}
        inert={!revealed}
        aria-hidden={!revealed}
      >
        {children}
      </div>
      <AnimatePresence onExitComplete={() => setRevealed(true)}>
        {!closing && (
          <motion.div
            key="student-entry"
            className="student-entry"
            initial={false}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.45, ease: 'easeInOut' }}
          >
            <header className="entry-header">
              <span className="entry-brand"><img src="/favicon.svg" alt="" />SpeakQuick</span>
              <button
                className="entry-skip"
                type="button"
                aria-label="Skip intro"
                title="Skip intro"
                onClick={() => setClosing(true)}
              >
                <SkipForward size={20} aria-hidden="true" />
              </button>
            </header>
            <div className="entry-center">
              <div
                className="entry-progress"
                role="progressbar"
                aria-label="Opening your student workspace"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress}
              >
                <span className="entry-percent" aria-hidden="true">{progress}<span>%</span></span>
                <div className="entry-track" aria-hidden="true">
                  <span style={{ transform: `scaleX(${progress / 100})` }} />
                </div>
              </div>
              <div className="entry-globe" aria-hidden="true" data-ready={earthReady}>
                <div className="entry-globe-fallback" />
                <div className="entry-earth-scene">
                  <Suspense fallback={null}>
                    <EarthScene onReady={onEarthReady} />
                  </Suspense>
                </div>
                <div className="entry-message-anchor" style={{ left: greeting.left, top: greeting.top }}>
                  <motion.span
                    key={greeting.language}
                    className="entry-message"
                    lang={greeting.language}
                    style={{ '--message-color': greeting.color }}
                    initial={{ opacity: 0, scale: 0.65, y: 10 }}
                    animate={{ opacity: [0, 1, 1, 0], scale: [0.65, 1, 1, 0.92], y: [10, 0, 0, -5] }}
                    transition={{ duration: GREETING_DURATION_MS / 1000, times: [0, 0.14, 0.9, 1], ease: 'easeInOut' }}
                  >
                    {greeting.word}
                  </motion.span>
                </div>
              </div>
              <div className="entry-greeting" role="status">
                <h1>Your world of learning.</h1>
                <p>{progress === 100 ? 'Welcome to your workspace.' : 'Opening your student workspace...'}</p>
              </div>
            </div>
            <footer className="entry-footer">Learn. Connect. Speak.</footer>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
