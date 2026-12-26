import { useState } from 'react';
import { Download, Eye, File, FileArchive, FileAudio, FileImage, FileSpreadsheet, FileText, FileVideo } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { downloadApiFile, openApiFile } from '../../services/api.js';
import { FilePreview, previewKind } from './FilePreview.jsx';

// Те же расширения, что сервер показывает в браузере: документы, фото, текст, видео и аудио.
const OPENABLE = /\.(pdf|jpe?g|png|gif|webp|heic|heif|avif|txt|docx?|xlsx?|pptx?|rtf|mp4|m4v|mov|webm|ogv|mp3|m4a|aac|wav|ogg|oga)$/i;
export const canOpenInBrowser = file => OPENABLE.test(file?.name || '');

// 404 — файла больше нет в хранилище: объясняем это на языке сайта, а не текстом сервера.
export const fileErrorMessage = (error, t) => (error?.status === 404 ? t('file.missing') : error?.message);
// 507 — хранилище заполнено до лимита: загрузка отклонена, чтобы не выйти за бесплатный объём.
export const uploadErrorMessage = (error, t) => (error?.status === 507 ? t('file.storageFull') : error?.message);

// Видео и архивы весят гигабайты, поэтому размер подбирает подходящую единицу.
export function formatFileSize(bytes) {
  const units = ['KB', 'MB', 'GB'];
  let value = Math.max(1, bytes / 1024);
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit++; }
  return `${value >= 10 || unit === 0 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
}

const extension = name => (String(name).match(/\.([a-z0-9]{1,5})$/i)?.[1] || '').toUpperCase();
// Значок по типу файла: с первого взгляда видно, фото это, документ или видео.
export function fileIcon(name) {
  const ext = extension(name).toLowerCase();
  if (/^(jpe?g|png|gif|webp|heic|heif|avif|svg)$/.test(ext)) return FileImage;
  if (/^(mp4|m4v|mov|webm|ogv|avi|mkv)$/.test(ext)) return FileVideo;
  if (/^(mp3|m4a|aac|wav|ogg|oga|flac)$/.test(ext)) return FileAudio;
  if (/^(xlsx?|csv|ods)$/.test(ext)) return FileSpreadsheet;
  if (/^(zip|rar|7z|tar|gz)$/.test(ext)) return FileArchive;
  if (/^(pdf|docx?|txt|rtf|odt|pptx?)$/.test(ext)) return FileText;
  return File;
}

// Квадратная кнопка-значок с подсказкой; используется во всём экране задания.
export function IconButton({ icon: Icon, label, onClick, disabled, type = 'button' }) {
  return <button type={type} className="hd-icon-btn" onClick={onClick} disabled={disabled} aria-label={label} data-tip={label}>
    <Icon size={18} aria-hidden="true" />
  </button>;
}

// Строка файла: значок типа, имя, «PNG · 5 MB» и справа кнопки-значки.
// actions — свои кнопки (например, «убрать файл» в форме ответа); по умолчанию «открыть» и «скачать».
export function FileRow({ file, path, onError, actions }) {
  const { t } = useI18n();
  // Фото, видео, аудио и PDF открываются поверх окна, а не в новой вкладке.
  const [previewing, setPreviewing] = useState(false);
  const Icon = fileIcon(file.name);
  const fail = error => onError?.(fileErrorMessage(error, t));
  const run = action => async () => {
    onError?.('');
    try { await action(path); } catch (error) { fail(error); }
  };
  const open = () => { if (previewKind(file)) { onError?.(''); setPreviewing(true); } else run(openApiFile)(); };
  const ext = extension(file.name);
  return <div className="hd-file">
    <span className="hd-file-icon" aria-hidden="true"><Icon size={20} /></span>
    <span className="hd-file-name"><strong title={file.name}>{file.name}</strong><small>{ext ? `${ext} · ` : ''}{formatFileSize(file.size)}</small></span>
    <span className="hd-file-actions">
      {actions ?? <>
        {canOpenInBrowser(file) && <IconButton icon={Eye} label={t('file.open')} onClick={open} />}
        <IconButton icon={Download} label={t('file.download')} onClick={run(downloadApiFile)} />
      </>}
    </span>
    {previewing && <FilePreview file={file} path={path} onClose={() => setPreviewing(false)} onError={fail} />}
  </div>;
}
