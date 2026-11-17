import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Download, ExternalLink, FolderOpen, Link2, MonitorPlay, Trash2 } from 'lucide-react';
import { MenuCharacterRain } from '../navigation/MenuCharacterRain.jsx';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { downloadApiFile } from '../../services/api.js';

// Плитка раздела в стиле карточек с главной: тёмная карточка с бегущими иероглифами, значок и номер сверху,
// счётчик и название снизу. При наведении по диагонали проявляется светлая сторона с зелёной рамкой;
// открытый раздел остаётся светлым.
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

export function WorkspaceTile({ index, icon, title, meta, active, onOpen }) {
  const [hovered, setHovered] = useState(false);
  const reduceMotion = useReducedMotion();
  const lit = hovered || active;
  return <motion.button
    type="button"
    className={`signal-card workspace-tile ${active ? 'active' : ''}`}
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
export function WorkspaceMaterials({ materials, teacher = false, onDelete }) {
  const { t, language } = useI18n();
  const [error, setError] = useState('');
  const host = url => { try { return new URL(url).hostname; } catch { return url; } };
  const date = value => new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short' }).format(new Date(value));
  const download = async item => {
    setError('');
    try { await downloadApiFile(`/workspace/materials/${item.id}/attachments/${item.attachment.id}`); }
    catch (failure) { setError(failure.message); }
  };
  const remove = async item => {
    if (!window.confirm(t('materials.deleteConfirm', { title: item.title }))) return;
    setError('');
    try { await onDelete(item); } catch (failure) { setError(failure.message); }
  };

  if (!materials.length) {
    return <div className="workspace-materials-empty"><FolderOpen size={26} strokeWidth={1.5} /><p>{t(teacher ? 'materials.noneSent' : 'workspace.noMaterials')}</p></div>;
  }
  return <div className="workspace-materials-list">
    {error && <p className="workspace-error" role="alert">{error}</p>}
    {materials.map(item => <section key={item.id} className="workspace-materials-group">
      <header className="workspace-materials-head">
        <div>
          <h4 className="workspace-materials-title">{item.title}</h4>
          <small>{teacher
            ? t('materials.sentTo', { name: item.groupName ? `${item.groupName} · ${item.student?.name ?? ''}` : item.student?.name ?? '', date: date(item.createdAt) })
            : t('materials.from', { name: item.teacher?.name ?? '', date: date(item.createdAt) })}</small>
        </div>
        {teacher && <button type="button" className="workspace-icon danger" onClick={() => remove(item)} title={t('people.delete')} aria-label={t('materials.delete', { title: item.title })}><Trash2 size={16} /></button>}
      </header>
      {item.note && <p className="workspace-materials-note">{item.note}</p>}
      <div className="workspace-materials">
        {item.attachment && <button type="button" onClick={() => download(item)}>
          <Download size={18} /><span><strong>{item.attachment.name}</strong><small>{fileSize(item.attachment.size)}</small></span>
        </button>}
        {item.resourceUrl && <a href={item.resourceUrl} target="_blank" rel="noreferrer">
          <Link2 size={18} /><span><strong>{t('detail.openMaterial')}</strong><small>{host(item.resourceUrl)}</small></span><ExternalLink size={16} />
        </a>}
        {item.zoomUrl && <a href={item.zoomUrl} target="_blank" rel="noreferrer">
          <MonitorPlay size={18} /><span><strong>{t('detail.watchZoom')}</strong><small>{host(item.zoomUrl)}</small></span><ExternalLink size={16} />
        </a>}
      </div>
    </section>)}
  </div>;
}
