import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Download, ExternalLink, FolderOpen, Link2, MonitorPlay, Trash2 } from 'lucide-react';
import { MenuCharacterRain } from '../navigation/MenuCharacterRain.jsx';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { downloadApiFile, openApiFile } from '../../services/api.js';
import { canOpenInBrowser, fileErrorMessage } from './FileCard.jsx';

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
  const lit = hovered || active || news > 0;
  return <motion.button
    type="button"
    className={`signal-card workspace-tile ${active ? 'active' : ''} ${news > 0 ? 'has-news' : ''}`}
    onClick={onOpen}
    aria-label={`${title}. ${meta}`}
    aria-current={active ? 'true' : undefined}
    onHoverStart={() => setHovered(true)}
    onHoverEnd={() => setHovered(false)}
    onFocus={() => setHovered(true)}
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

export function WorkspaceMaterials({ materials, teacher = false, onDelete }) {
  const { t, language } = useI18n();
  const [error, setError] = useState('');
  const host = url => { try { return new URL(url).hostname; } catch { return url; } };
  const date = value => new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short' }).format(new Date(value));
  // Ссылка запрашивается по нажатию: «Открыть» показывает файл на телефоне, «Скачать» сохраняет.
  const fileAction = action => async item => {
    setError('');
    try { await action(`/workspace/materials/${item.id}/attachments/${item.attachment.id}`); }
    catch (failure) { setError(fileErrorMessage(failure, t)); }
  };
  const download = fileAction(downloadApiFile);
  const open = fileAction(openApiFile);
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
              <ExternalLink size={16} aria-hidden="true" /><span>{t('file.open')}</span>
            </button>}
            {item.resourceUrl && <a href={item.resourceUrl} target="_blank" rel="noreferrer">
              <Link2 size={16} aria-hidden="true" /><span>{t('detail.openMaterial')}</span><small>{host(item.resourceUrl)}</small>
            </a>}
            {item.zoomUrl && <a href={item.zoomUrl} target="_blank" rel="noreferrer">
              <MonitorPlay size={16} aria-hidden="true" /><span>{t('detail.watchZoom')}</span><small>{host(item.zoomUrl)}</small>
            </a>}
          </div>
        </div>
        {teacher && <div className="nt-actions"><button type="button" className="nt-delete" onClick={() => remove(item)} title={t('people.delete')} aria-label={t('materials.delete', { title: item.title })}><Trash2 size={17} /></button></div>}
      </li>)}
    </ul>
  </div>;
}
