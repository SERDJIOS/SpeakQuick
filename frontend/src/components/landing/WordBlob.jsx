import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { wordOfDay } from './word-of-day.js';
import './word-blob.css';

// Первый клик показывает слово на языке сайта, каждый следующий — очередной перевод,
// после последнего языка помпон возвращается.
const LANGS = ['ru', 'en', 'de', 'es'];
// Пушистый помпон на месте прежней фигуры; при наведении он уменьшается и исчезает.
const FLUFF = '/images/landing/fluffy.png';

// Подпись под картинкой: буквы появляются по очереди, длинные фразы переносятся по пробелам.
function WordText({ text, lang, leaving, first }) {
  const parts = text.split(' ');
  // Размер считается по самому длинному слову фразы.
  const longest = Math.max(6, ...parts.map(part => part.length));
  let index = 0;
  return <strong className={`word-text ${leaving ? 'is-leaving' : ''} ${first ? 'is-first' : ''}`} lang={lang} style={{ '--len': longest }}>
    {parts.map((part, partIndex) => <span className="word-part" key={partIndex}>
      {Array.from(part).map(letter => <span key={index} style={{ '--i': index++ }}>{letter}</span>)}
    </span>)}
  </strong>;
}

export function WordBlob() {
  const { language, t } = useI18n();
  const word = useMemo(() => wordOfDay(), []);
  const order = useMemo(() => [language, ...LANGS.filter(code => code !== language)], [language]);
  const image = `/images/words/${word.img}.png`;
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [previous, setPrevious] = useState(null);
  const [fallback, setFallback] = useState(false);
  const root = useRef(null);
  const canvas = useRef(null);
  const scene = useRef(null);

  useEffect(() => {
    let disposed = false;
    let observer;
    let visible = true;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const onVisibility = () => (document.hidden ? scene.current?.stop() : visible && scene.current?.start());
    const onResize = () => scene.current?.resize();
    // Three.js грузится отдельным чанком, чтобы не задерживать первый экран.
    import('./fluff-scene.js').then(({ createFluffScene }) => {
      if (disposed || !canvas.current) return;
      try {
        scene.current = createFluffScene(canvas.current, { reducedMotion, src: FLUFF });
      } catch {
        setFallback(true);
        return;
      }
      // Рисуем только когда пузырь виден на экране и вкладка активна.
      observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !document.hidden) scene.current?.start();
        else scene.current?.stop();
      });
      observer.observe(root.current);
      window.addEventListener('resize', onResize);
      document.addEventListener('visibilitychange', onVisibility);
    }).catch(() => setFallback(true));
    return () => {
      disposed = true;
      observer?.disconnect();
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  useEffect(() => { scene.current?.setHover(open); }, [open]);

  const close = () => { setOpen(false); setStep(0); setPrevious(null); };
  const advance = () => {
    if (!open) { setOpen(true); setStep(0); setPrevious(null); return; }
    if (step >= order.length - 1) { close(); return; }
    setPrevious(step);
    setStep(step + 1);
  };

  const lang = order[step];

  return <div ref={root} className={`word-blob ${open ? 'is-open' : ''} ${fallback ? 'no-webgl' : ''}`}>
    <button
      type="button"
      className="word-blob-stage"
      aria-pressed={open}
      aria-label={t('landing.wordOfDayLabel', { ru: word.ru, en: word.en, de: word.de, es: word.es })}
      onPointerMove={event => {
        const box = event.currentTarget.getBoundingClientRect();
        scene.current?.setPointer(((event.clientX - box.left) / box.width) * 2 - 1, -(((event.clientY - box.top) / box.height) * 2 - 1));
      }}
      onPointerLeave={event => {
        scene.current?.releasePointer();
        if (event.pointerType === 'mouse') close();
      }}
      onClick={advance}
    >
      <canvas ref={canvas} className="word-blob-canvas" aria-hidden="true" />
      <span className="word-blob-fallback" aria-hidden="true" />
      {/* Картинка появляется один раз и парит, а подпись под ней сменяется переводами. */}
      <span className="word-blob-word" aria-hidden="true">
        {open && <img className="word-image" src={image} alt="" width="256" height="256" decoding="async" draggable="false" />}
        <span className="word-texts">
          {previous !== null && <WordText key={`out-${step}`} text={word[order[previous]]} lang={order[previous]} leaving />}
          <WordText key={`in-${step}`} text={word[lang]} lang={lang} first={step === 0} />
        </span>
      </span>
    </button>
    <p className="word-blob-hint" aria-hidden="true">
      <span className="hint-hover">{t(open ? 'landing.wordOfDayNext' : 'landing.wordOfDayHover')}</span>
      <span className="hint-touch">{t(open ? 'landing.wordOfDayNextTap' : 'landing.wordOfDayTap')}</span>
    </p>
  </div>;
}
