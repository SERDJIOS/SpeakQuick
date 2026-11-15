import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { wordOfDay } from './word-of-day.js';
import './word-blob.css';

// Один клик запускает показ: слово на языке сайта, затем переводы сами сменяются каждые 2 секунды,
// после последнего языка помпон возвращается. Повторный клик во время показа возвращает помпон сразу.
const STEP_MS = 2000;
// Помпон плывёт за курсором внутри тёмной карточки: отступ от краёв карточки и от текста, доля прозрачных полей холста.
const EDGE_PX = 32;
const TEXT_GAP_PX = 48;
const CANVAS_INSET = 0.07;
// Зазор между мехом и подсказкой «Кликните — слово дня», которая стоит на месте.
const HINT_GAP_PX = 8;
// По вертикали карточка невысокая, поэтому помпон откликается уже на курсор в верхней или нижней трети экрана.
const VERTICAL_REACH = 0.3;
// Помпон не гонится за курсором, а медленно дрейфует в его сторону: не быстрее DRIFT_MAX_SPEED пикселей в секунду,
// а у цели ещё медленнее.
const DRIFT_MAX_SPEED = 14;
const DRIFT_EASE = 0.45;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// На компьютере помпон очень медленно смещается в ту сторону экрана, где остался курсор (вверх, вниз, вправо),
// но не заходит на текст карточки и не выходит за её края. На сенсорных экранах и при «уменьшить движение» стоит на месте.
function useFollowCursor(root) {
  useEffect(() => {
    const blob = root.current;
    const card = blob?.closest('.landing-hero-card');
    const text = card?.querySelector('.landing-hero-content');
    const stage = blob?.querySelector('.word-blob-stage');
    const hint = blob?.querySelector('.word-blob-hint');
    if (!card || !text || !stage || !hint) return undefined;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const current = { x: 0, y: 0 };
    const target = { x: 0, y: 0 };
    let frame = 0;
    let lastTime = 0;

    // Двигается только сам помпон; подсказка под ним стоит на месте по центру. Допустимый сдвиг считается
    // от исходного места: видимый мех (без прозрачных полей холста) остаётся в карточке, не заходит на текст
    // и не опускается на подсказку.
    const limits = () => {
      const cardBox = card.getBoundingClientRect();
      const textBox = text.getBoundingClientRect();
      const stageBox = stage.getBoundingClientRect();
      const hintBox = hint.getBoundingClientRect();
      const inset = stageBox.width * CANVAS_INSET;
      const rest = {
        left: stageBox.left + inset - current.x,
        right: stageBox.right - inset - current.x,
        top: stageBox.top + inset - current.y,
        bottom: stageBox.bottom - inset - current.y,
      };
      // На узкой карточке текст стоит над помпоном, на широкой — слева от него.
      const stacked = stageBox.top - current.y >= textBox.bottom - 1;
      const minLeft = stacked ? cardBox.left + EDGE_PX : textBox.right + TEXT_GAP_PX;
      const minTop = stacked ? textBox.bottom + TEXT_GAP_PX / 2 : cardBox.top + EDGE_PX;
      return {
        minX: Math.min(0, minLeft - rest.left), maxX: Math.max(0, cardBox.right - EDGE_PX - rest.right),
        minY: Math.min(0, minTop - rest.top), maxY: Math.max(0, Math.min(cardBox.bottom - EDGE_PX, hintBox.top - HINT_GAP_PX) - rest.bottom),
        card: cardBox,
      };
    };

    const step = time => {
      const seconds = lastTime ? Math.min((time - lastTime) / 1000, 0.1) : 0;
      lastTime = time;
      const dx = target.x - current.x;
      const dy = target.y - current.y;
      const distance = Math.hypot(dx, dy);
      if (distance < 0.2) { frame = 0; lastTime = 0; return; }
      // Скорость падает у цели, но не больше DRIFT_MAX_SPEED: движение заметно только со временем.
      const move = Math.min(distance, Math.min(DRIFT_MAX_SPEED, distance * DRIFT_EASE) * seconds);
      current.x += (dx / distance) * move;
      current.y += (dy / distance) * move;
      stage.style.transform = `translate3d(${current.x.toFixed(2)}px, ${current.y.toFixed(2)}px, 0)`;
      frame = requestAnimationFrame(step);
    };
    // Курсор задаёт только сторону и «насколько далеко»: край карточки (или дальше) — до упора, центр — на месте.
    const aimAt = (clientX, clientY) => {
      const box = limits();
      const towardX = clamp((clientX - (box.card.left + box.card.width / 2)) / (box.card.width / 2), -1, 1);
      const towardY = clamp((clientY - (box.card.top + box.card.height / 2)) / (box.card.height * VERTICAL_REACH), -1, 1);
      target.x = towardX >= 0 ? towardX * box.maxX : -towardX * box.minX;
      target.y = towardY >= 0 ? towardY * box.maxY : -towardY * box.minY;
      if (!frame) frame = requestAnimationFrame(step);
    };
    let last = null;
    const onMove = event => {
      if (event.pointerType !== 'mouse') return;
      last = { x: event.clientX, y: event.clientY };
      aimAt(last.x, last.y);
    };
    // При изменении размера окна пересчитываем границы для последней точки курсора.
    const onResize = () => (last ? aimAt(last.x, last.y) : undefined);

    // Курсор где угодно на экране, не только над карточкой.
    window.addEventListener('pointermove', onMove);
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('resize', onResize);
      stage.style.transform = '';
    };
  }, [root]);
}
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
  useFollowCursor(root);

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
  const toggle = () => {
    if (open) { close(); return; }
    setOpen(true); setStep(0); setPrevious(null);
  };

  useEffect(() => {
    if (!open) return undefined;
    const timer = window.setTimeout(() => {
      if (step >= order.length - 1) { close(); return; }
      setPrevious(step);
      setStep(step + 1);
    }, STEP_MS);
    return () => window.clearTimeout(timer);
  }, [open, step, order.length]);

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
      onPointerLeave={() => scene.current?.releasePointer()}
      onClick={toggle}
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
