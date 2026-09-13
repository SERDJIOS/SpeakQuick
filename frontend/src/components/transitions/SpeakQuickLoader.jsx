import { useEffect, useState } from 'react';

const LOADER_DURATION_MS = 3400;
const LOADER_EVENT = 'speakquick:loading';
const LOADER_LABEL = 'SpeakQuick';

export function SpeakQuickLoader() {
  const [visible, setVisible] = useState(true);
  const [animationCycle, setAnimationCycle] = useState(0);

  // Начальная загрузка и переходы из хедера используют один таймер и каждый раз перезапускают оборот.
  useEffect(() => {
    let timer;
    const startLoading = () => {
      window.clearTimeout(timer);
      setVisible(true);
      setAnimationCycle(cycle => cycle + 1);
      timer = window.setTimeout(() => setVisible(false), LOADER_DURATION_MS);
    };

    startLoading();
    window.addEventListener(LOADER_EVENT, startLoading);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(LOADER_EVENT, startLoading);
    };
  }, []);

  if (!visible) return null;

  return (
    // Новая заставка намеренно состоит только из названия бренда без процентов и декораций.
    <div className="speakquick-loader" role="status" aria-label="SpeakQuick loading">
      <span className="speakquick-loader-word" key={animationCycle} aria-hidden="true">
        {Array.from(LOADER_LABEL).map((letter, index) => (
          <span
            className="speakquick-loader-letter"
            key={letter + index}
            style={{ '--loader-letter-index': index, '--loader-letter-angle': `${-112 + index * 7}deg` }}
          >
            {letter}
          </span>
        ))}
      </span>
    </div>
  );
}
