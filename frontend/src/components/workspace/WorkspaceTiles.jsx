import { useState } from 'react';
import { Download, ExternalLink, FolderOpen, Link2, MonitorPlay } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { downloadApiFile } from '../../services/api.js';

// Плитка раздела: чёрный квадрат с крупным названием, буквы которого при наведении
// загораются зелёным волной — как «SpeakQuick» в футере.
export function WorkspaceTile({ index, title, meta, active, onOpen }) {
  const letters = Array.from(title);
  return <button type="button" className={`workspace-tile ${active ? 'active' : ''}`} onClick={onOpen} aria-label={`${title}. ${meta}`}>
    <span className="workspace-tile-word" aria-hidden="true" style={{ '--letters': Math.max(letters.length, 5) }}>
      {letters.map((letter, i) => <span key={i} style={{ '--letter-index': i }}>{letter === ' ' ? ' ' : letter}</span>)}
    </span>
    <span className="workspace-tile-meta" aria-hidden="true">
      <small>{String(index).padStart(2, '0')}</small>
      <strong>{title}</strong>
      <em>{meta}</em>
    </span>
  </button>;
}

const fileSize = bytes => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

// Все материалы ученика в одном месте: файлы, ссылки и записи уроков из заданий.
export function WorkspaceMaterials({ items, onOpenHomework }) {
  const { t } = useI18n();
  const [error, setError] = useState('');
  const withMaterials = items.filter(item => item.attachment || item.resourceUrl || item.zoomUrl);
  const host = url => { try { return new URL(url).hostname; } catch { return url; } };
  const download = async item => {
    setError('');
    try { await downloadApiFile(`/workspace/homework/${item.id}/attachments/${item.attachment.id}`); }
    catch (failure) { setError(failure.message); }
  };

  if (!withMaterials.length) {
    return <div className="workspace-materials-empty"><FolderOpen size={26} strokeWidth={1.5} /><p>{t('workspace.noMaterials')}</p></div>;
  }
  return <div className="workspace-materials-list">
    {error && <p className="workspace-error" role="alert">{error}</p>}
    {withMaterials.map(item => <section key={item.id} className="workspace-materials-group">
      <button type="button" className="workspace-materials-title" onClick={() => onOpenHomework(item.id)}>{item.title}</button>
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
