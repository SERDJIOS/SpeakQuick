import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { createFileLink, downloadApiFile, openApiFile } from '../../services/api.js';
import { fileIcon } from './FileCard.jsx';
import './file-preview.css';

// Что сайт показывает сам, поверх окна: фото, видео, аудио, PDF и текст. Документы Office браузер
// показать не умеет — их, как и раньше, открывает телефон (на iPhone — встроенным просмотрщиком).
const KINDS = [
  ['image', /\.(jpe?g|png|gif|webp|avif|heic|heif)$/i],
  ['video', /\.(mp4|m4v|mov|webm|ogv)$/i],
  ['audio', /\.(mp3|m4a|aac|wav|ogg|oga)$/i],
  ['pdf', /\.pdf$/i],
  ['text', /\.txt$/i],
];
export const previewKind = file => KINDS.find(([, pattern]) => pattern.test(file?.name || ''))?.[0] || null;
// Chrome на Android не показывает PDF внутри страницы — там окно сразу предлагает скачать или открыть файл.
const inlinePdf = () => !/Android/i.test(navigator.userAgent);

// Сдвиг пальцем, после которого окно закрывается: в сторону или вниз.
const SWIPE_CLOSE = 90;

// Просмотр файла поверх окна задания: закрывается крестиком, Escape, нажатием на фон или смахиванием.
// onError получает ошибку ссылки (например, 404 — файл пропал), окно при этом закрывается.
export function FilePreview({ file, path, onClose, onError }) {
  const { t } = useI18n();
  const kind = previewKind(file);
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(kind === 'pdf' && !inlinePdf());
  const [drag, setDrag] = useState(null);
  const [leaving, setLeaving] = useState(null);
  const start = useRef(null);
  const closeButton = useRef(null);
  const Icon = fileIcon(file.name);

  useEffect(() => {
    let cancelled = false;
    if (failed) return undefined;
    createFileLink(path, kind === 'video' || kind === 'audio' ? 'stream' : 'open')
      .then(link => { if (!cancelled) setUrl(link); })
      .catch(error => { if (!cancelled) { onClose(); onError?.(error); } });
    return () => { cancelled = true; };
  }, [path]);

  useEffect(() => {
    const previous = document.activeElement;
    // Фокус на крестике для клавиатуры, но без зелёной рамки при открытии мышью или пальцем.
    closeButton.current?.focus({ focusVisible: false });
    // Escape закрывает только просмотр, а не окно задания под ним.
    const onKey = event => {
      if (event.key !== 'Escape') return;
      event.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => { window.removeEventListener('keydown', onKey, true); previous?.focus?.(); };
  }, []);

  const leave = direction => {
    setLeaving(direction);
    window.setTimeout(onClose, 200);
  };
  // Смахивание работает пальцем на фото, на заголовке и на пустом месте; видео, аудио и PDF
  // оставляют касания своим кнопкам и прокрутке.
  const onPointerDown = event => {
    if (event.pointerType === 'mouse' || event.target.closest('video, audio, iframe, button, a')) return;
    start.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const onPointerMove = event => {
    if (!start.current || start.current.id !== event.pointerId) return;
    setDrag({ x: event.clientX - start.current.x, y: event.clientY - start.current.y });
  };
  const onPointerEnd = () => {
    if (!start.current) return;
    start.current = null;
    const { x = 0, y = 0 } = drag || {};
    setDrag(null);
    if (Math.abs(x) > SWIPE_CLOSE && Math.abs(x) > Math.abs(y)) leave(x > 0 ? 'right' : 'left');
    else if (y > SWIPE_CLOSE) leave('down');
  };
  const shift = drag ? Math.max(Math.abs(drag.x), Math.max(drag.y, 0)) : 0;
  const frameStyle = drag ? {
    transform: `translate(${drag.x}px, ${Math.max(drag.y, 0)}px) scale(${1 - Math.min(shift, 300) / 3000})`,
    opacity: 1 - Math.min(shift, 300) / 600,
    transition: 'none',
  } : undefined;

  const fallback = <div className="fp-fallback">
    <span className="fp-fallback-icon" aria-hidden="true"><Icon size={28} /></span>
    <p>{t('preview.unavailable')}</p>
    <div className="fp-fallback-actions">
      <button type="button" className="hd-btn is-primary" onClick={() => downloadApiFile(path).catch(onError)}><Download size={18} aria-hidden="true" />{t('file.download')}</button>
      <button type="button" className="hd-btn" onClick={() => openApiFile(path).catch(onError)}>{t('file.open')}</button>
    </div>
  </div>;
  const loading = <div className="workspace-player-loading" role="status" aria-label={t('common.loading')} />;
  const content = failed ? fallback : !url ? loading
    : kind === 'image' ? <img src={url} alt={file.name} draggable="false" onError={() => setFailed(true)} />
      : kind === 'video' ? <video src={url} controls autoPlay playsInline onError={() => setFailed(true)} aria-label={file.name} />
        : kind === 'audio' ? <audio src={url} controls autoPlay onError={() => setFailed(true)} aria-label={file.name} />
          : <iframe src={url} title={file.name} />;

  return createPortal(
    <div className={`fp-backdrop${leaving ? ' is-leaving' : ''}`} role="dialog" aria-modal="true" aria-label={file.name}
      onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      {/* Фото показывается само по себе, без рамки и заголовка: только кнопки в его углу. */}
      <div className={`fp-frame is-${kind}${kind === 'image' && !failed ? ' is-photo' : ''}${leaving ? ` is-leaving-${leaving}` : ''}`} style={frameStyle}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}>
        <header className="fp-head">
          <strong title={file.name}>{file.name}</strong>
          <button type="button" className="fp-btn" onClick={() => downloadApiFile(path).catch(onError)} aria-label={t('file.download')} data-tip={t('file.download')}>
            <Download size={18} aria-hidden="true" />
          </button>
          <button ref={closeButton} type="button" className="fp-btn is-close" onClick={onClose} aria-label={t('common.close')} data-tip={t('common.close')}>
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <div className="fp-stage">{content}</div>
      </div>
    </div>,
    document.body,
  );
}
