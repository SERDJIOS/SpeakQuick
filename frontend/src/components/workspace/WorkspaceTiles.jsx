import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Download, ExternalLink, Eye, FolderOpen, Link2, MonitorPlay, Pencil, Trash2, Upload } from 'lucide-react';
import { MenuCharacterRain } from '../navigation/MenuCharacterRain.jsx';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { downloadApiFile, openApiFile, uploadApiForm } from '../../services/api.js';
import { canOpenInBrowser, fileErrorMessage, uploadErrorMessage } from './FileCard.jsx';
import { FilePreview, previewKind } from './FilePreview.jsx';
import { useTouchPulse } from '../../utils/touch-pulse.js';

// Плитка раздела в стиле карточек с главной: тёмная карточка с бегущими иероглифами, значок и номер сверху,
// счётчик и название снизу. При наведении по диагонали проявляется светлая сторона с зелёной рамкой;
// открытый раздел остаётся светлым. Если в разделе есть новое (news > 0), плитка сама переходит
// на светлую сторону и пульсирует зелёным, пока новое не просмотрено.
function TileFace({ icon: Icon, index, title, meta }) {
  return <>
    <MenuCharacterRain step={30} columns={16} seed={index} />
    <span className="signal-card-top">
      <span className="signal-card-icon"><Icon size={22} strokeWidth={1.6} /></span>
      <span className="signal-card-index">{String(index).padStart(2, '0')}</span>
    </span>
    <span className="signal-card-body">
      <span className="signal-card-label">{meta}</span>
      <strong className="signal-card-value">{title}</strong>
    </span>
  </>;
}

export function WorkspaceTile({ index, icon, title, meta, active, onOpen, news = 0 }) {
  const [hovered, setHovered] = useState(false);
  const reduceMotion = useReducedMotion();
  const touch = useTouchPulse();
  const opening = useRef();
  useEffect(() => () => clearTimeout(opening.current), []);
  const lit = hovered || touch.pulsing || active || news > 0;
  // Пальцем: сначала видна дуга, окно открывается чуть позже. Мышью и клавиатурой — сразу.
  const open = () => {
    if (!touch.pulse() || reduceMotion) { onOpen(); return; }
    clearTimeout(opening.current);
    opening.current = setTimeout(onOpen, 320);
  };
  return <motion.button
    type="button"
    className={`signal-card workspace-tile ${active ? 'active' : ''} ${news > 0 ? 'has-news' : ''}`}
    onPointerDown={touch.onPointerDown}
    onClick={open}
    aria-label={`${title}. ${meta}`}
    aria-current={active ? 'true' : undefined}
    onHoverStart={() => setHovered(true)}
    onHoverEnd={() => setHovered(false)}
    onFocus={event => { if (event.currentTarget.matches(':focus-visible')) setHovered(true); }}
    onBlur={() => setHovered(false)}
  >
    <span className="signal-card-face" aria-hidden="true"><TileFace icon={icon} index={index} title={title} meta={meta} /></span>
    <motion.span
      className="signal-card-face signal-card-face--inverted"
      aria-hidden="true"
      initial={false}
      animate={{ clipPath: lit ? 'ellipse(160% 140% at 0% 0%)' : 'ellipse(0% 0% at 0% 0%)' }}
      transition={{ duration: reduceMotion ? 0 : lit ? 0.55 : 0.4, ease: [0.65, 0, 0.35, 1] }}
    >
      <TileFace icon={icon} index={index} title={title} meta={meta} />
    </motion.span>
  </motion.button>;
}

const fileSize = bytes => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

// Материалы от учителя (не домашние задания): файл, ссылка или запись урока с комментарием.
// Ученик видит полученные материалы; учитель — отправленные, с адресатом и кнопкой удаления.
// Копии одного группового материала: та же группа, то же название и отправка в одну минуту.
export function groupCopies(materials) {
  const groups = new Map();
  for (const item of materials) {
    const key = item.groupName ? `${item.groupName}|${item.title}|${String(item.createdAt).slice(0, 16)}` : item.id;
    if (groups.has(key)) groups.get(key).copies.push(item);
    else groups.set(key, { ...item, copies: [item] });
  }
  return [...groups.values()];
}

// Правка отправленного материала прямо в карточке: новое название и/или другой файл.
// Материал группы меняется у всех участников сразу; ученик не получает нового уведомления.
function MaterialEditor({ item, onSaved, onCancel }) {
  const { t } = useI18n();
  const [title, setTitle] = useState(item.title);
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');
  const busy = progress !== null;
  const newTitle = title.trim();
  const save = async event => {
    event.preventDefault();
    if (!newTitle) return;
    if (newTitle === item.title && !file) { onCancel(); return; }
    setError('');
    setProgress(0);
    try {
      const body = new FormData();
      if (newTitle !== item.title) body.append('title', newTitle);
      const others = item.copies.map(copy => copy.id).filter(id => id !== item.id);
      if (others.length) body.append('copies', others.join(','));
      if (file) body.append('attachment', file);
      await uploadApiForm(`/workspace/materials/${item.id}`, body, setProgress, 'PATCH');
      await onSaved();
    } catch (failure) { setError(uploadErrorMessage(failure, t)); }
    finally { setProgress(null); }
  };
  return <form className="material-edit" onSubmit={save}>
    <label className="material-edit-field">
      <span>{t('materials.titleLabel')}</span>
      <input value={title} maxLength={160} required autoFocus disabled={busy} onChange={event => setTitle(event.target.value)} />
    </label>
    <div className="material-edit-file">
      <label className={`hd-btn${busy ? ' is-disabled' : ''}`}>
        <Upload size={17} aria-hidden="true" />{t(item.attachment ? 'materials.replaceFile' : 'materials.addFile')}
        <input type="file" disabled={busy} onChange={event => setFile(event.target.files?.[0] || null)} />
      </label>
      <span>{file ? t('materials.newFile', { name: file.name }) : item.attachment ? t('materials.currentFile', { name: item.attachment.name }) : t('materials.noFile')}</span>
    </div>
    {item.copies.length > 1 && <p className="material-edit-hint">{t('materials.editGroupHint', { count: item.copies.length })}</p>}
    {error && <p className="workspace-error" role="alert">{error}</p>}
    <div className="material-edit-actions">
      <button type="submit" className="hd-btn is-primary" disabled={busy || !newTitle}>{busy ? `${t('materials.saving')} · ${progress}%` : t('materials.save')}</button>
      <button type="button" className="hd-btn" onClick={onCancel} disabled={busy}>{t('common.cancel')}</button>
    </div>
  </form>;
}

export function WorkspaceMaterials({ materials, teacher = false, onDelete, onChanged }) {
  const { t, language } = useI18n();
  const [error, setError] = useState('');
  // Карточка, открытая на правку (название / файл).
  const [editingId, setEditingId] = useState(null);
  const host = url => { try { return new URL(url).hostname; } catch { return url; } };
  const date = value => new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short' }).format(new Date(value));
  // Ссылка запрашивается по нажатию: «Открыть» показывает файл на телефоне, «Скачать» сохраняет.
  const fileAction = action => async item => {
    setError('');
    try { await action(`/workspace/materials/${item.id}/attachments/${item.attachment.id}`); }
    catch (failure) { setError(fileErrorMessage(failure, t)); }
  };
  const download = fileAction(downloadApiFile);
  const openInTab = fileAction(openApiFile);
  // Фото, видео, аудио и PDF открываются поверх окна, остальное — как раньше, средствами телефона.
  const [previewItem, setPreviewItem] = useState(null);
  const open = item => { if (previewKind(item.attachment)) { setError(''); setPreviewItem(item); } else openInTab(item); };
  const remove = async item => {
    if (!window.confirm(t('materials.deleteConfirm', { title: item.title }))) return;
    setError('');
    try { for (const copy of item.copies) await onDelete(copy); } catch (failure) { setError(failure.message); }
  };

  // У учителя материал, отправленный группе, — одна карточка на всю группу, а не копия на каждого ученика.
  const items = teacher ? groupCopies(materials) : materials.map(item => ({ ...item, copies: [item] }));
  if (!materials.length) {
    return <p className="hw-empty">{t(teacher ? 'materials.noneSent' : 'workspace.noMaterials')}</p>;
  }
  return <div className="hw">
    {previewItem && <FilePreview file={previewItem.attachment} path={`/workspace/materials/${previewItem.id}/attachments/${previewItem.attachment.id}`}
      onClose={() => setPreviewItem(null)} onError={failure => setError(fileErrorMessage(failure, t))} />}
    {error && <p className="workspace-error" role="alert">{error}</p>}
    <ul className="hw-list">
      {items.map(item => <li key={item.id} className="hw-card nt-card material-card">
        <span className="nt-icon" aria-hidden="true"><FolderOpen size={19} /></span>
        <div className="hw-card-main">
          <h3>{item.title}</h3>
          {item.note && <p className="nt-message">{item.note}</p>}
          <p><span>{teacher
            ? t('materials.sentTo', { name: item.groupName ? `${item.groupName} (${item.copies.length})` : item.student?.name ?? '', date: date(item.createdAt) })
            : t('materials.from', { name: item.teacher?.name ?? '', date: date(item.createdAt) })}</span></p>
          <div className="material-links">
            {item.attachment && <button type="button" onClick={() => download(item)}>
              <Download size={16} aria-hidden="true" /><span>{item.attachment.name}</span><small>{fileSize(item.attachment.size)}</small>
            </button>}
            {item.attachment && canOpenInBrowser(item.attachment) && <button type="button" onClick={() => open(item)} aria-label={`${t('file.open')}: ${item.attachment.name}`}>
              {previewKind(item.attachment) ? <Eye size={16} aria-hidden="true" /> : <ExternalLink size={16} aria-hidden="true" />}<span>{t('file.open')}</span>
            </button>}
            {item.resourceUrl && <a href={item.resourceUrl} target="_blank" rel="noreferrer">
              <Link2 size={16} aria-hidden="true" /><span>{t('detail.openMaterial')}</span><small>{host(item.resourceUrl)}</small>
            </a>}
            {item.zoomUrl && <a href={item.zoomUrl} target="_blank" rel="noreferrer">
              <MonitorPlay size={16} aria-hidden="true" /><span>{t('detail.watchZoom')}</span><small>{host(item.zoomUrl)}</small>
            </a>}
          </div>
          {editingId === item.id && <MaterialEditor item={item} onCancel={() => setEditingId(null)}
            onSaved={async () => { await onChanged?.(); setEditingId(null); }} />}
        </div>
        {teacher && <div className="nt-actions"><button type="button" className="nt-delete is-edit" onClick={() => setEditingId(editingId === item.id ? null : item.id)} aria-expanded={editingId === item.id} title={t('people.edit')} aria-label={t('materials.edit', { title: item.title })}><Pencil size={16} /></button><button type="button" className="nt-delete" onClick={() => remove(item)} title={t('people.delete')} aria-label={t('materials.delete', { title: item.title })}><Trash2 size={17} /></button></div>}
      </li>)}
    </ul>
  </div>;
}
