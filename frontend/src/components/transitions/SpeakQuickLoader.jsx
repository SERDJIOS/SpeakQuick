import { useEffect, useLayoutEffect, useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider.jsx';

const BRAND = 'SpeakQuick';
const INTRO_MS = 820;
const EXIT_MS = 180;

export function SpeakQuickLoader() {
  const { t } = useI18n();
  const [phase, setPhase] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'done' : 'enter');
  const visible = phase !== 'done';

  useLayoutEffect(() => {
    if (!visible) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [visible]);

  useEffect(() => {
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motionPreference.matches) return undefined;

    const exitTimer = window.setTimeout(() => setPhase('exit'), INTRO_MS);
    const finishTimer = window.setTimeout(() => setPhase('done'), INTRO_MS + EXIT_MS);
    const skipAnimation = () => {
      if (!motionPreference.matches) return;
      window.clearTimeout(exitTimer);
      window.clearTimeout(finishTimer);
      setPhase('done');
    };
    motionPreference.addEventListener('change', skipAnimation);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(finishTimer);
      motionPreference.removeEventListener('change', skipAnimation);
    };
  }, []);

  if (!visible) return null;

  return <div className={`speakquick-loader${phase === 'exit' ? ' is-exiting' : ''}`} role="status" aria-label={`SpeakQuick: ${t('common.loading')}`}>
    <span className="speakquick-loader-word" aria-hidden="true">
      {Array.from(BRAND).map((letter, index) => <span className="speakquick-loader-letter" key={index} style={{ '--loader-letter-index': index }}>{letter}</span>)}
      <span className="speakquick-loader-dot" />
    </span>
  </div>;
}
