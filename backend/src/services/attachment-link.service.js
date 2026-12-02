import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { locateFile, signedFileUrl } from './file-storage.service.js';
import { getMaterialAttachment } from './materials.service.js';
import { getHomeworkAttachment } from './workspace.service.js';

// Файл бывает у домашнего задания и у материала: источник указан в ссылке.
const lookup = kind => (kind === 'material' ? getMaterialAttachment : getHomeworkAttachment);

// Отдельный ключ: ссылка на файл не может служить токеном входа, а токен входа — ссылкой.
const linkSecret = () => `${env.jwtSecret}:attachment-link`;
// Скачивание стартует сразу, а плеер обращается к файлу при каждой перемотке, поэтому живёт дольше.
// Открытый в браузере PDF тоже догружает страницы по ходу чтения.
const LINK_TTL = { download: '2m', stream: '6h', open: '1h' };
const TTL_SECONDS = { download: 120, stream: 6 * 3600, open: 3600 };
export const LINK_PURPOSES = Object.keys(LINK_TTL);
// Браузер часто не сообщает MIME для видео, поэтому тип дополнительно определяется по расширению.
const MEDIA_BY_EXTENSION = {
  mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/mp4', webm: 'video/webm', ogv: 'video/ogg',
  mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg', oga: 'audio/ogg',
};

// Возвращает тип для встроенного плеера или null, если файл можно только скачать.
export function playableType(file) {
  const declared = String(file.mimeType || '').toLowerCase();
  // QuickTime с H.264 — тот же контейнер, что MP4; так его воспроизводят Chrome и Firefox.
  if (declared === 'video/quicktime') return 'video/mp4';
  if (/^(video|audio)\/[\w.+-]+$/.test(declared)) return declared;
  return MEDIA_BY_EXTENSION[String(file.name || '').split('.').pop().toLowerCase()] || null;
}

// Что браузер (или просмотрщик телефона) показывает сам, не выполняя содержимое файла.
// Тип берётся по расширению, а не по MIME от загрузившего: HTML и SVG сюда не попадают никогда.
const VIEWABLE_BY_EXTENSION = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp',
  heic: 'image/heic', heif: 'image/heif', avif: 'image/avif',
  txt: 'text/plain; charset=utf-8',
  // Документы Office iPhone показывает встроенным просмотрщиком, Android и компьютер скачивают.
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  rtf: 'application/rtf',
};

// Тип для показа в браузере или null, если файл можно только скачать.
export function viewableType(file) {
  return VIEWABLE_BY_EXTENSION[String(file.name || '').split('.').pop().toLowerCase()] || playableType(file);
}

// Короткая ссылка позволяет браузеру скачать большой файл потоком прямо на диск,
// не загружая его в память вкладки, как это делает fetch().blob().
export async function createAttachmentLink(user, homeworkId, attachmentId, purpose = 'download', kind = 'homework') {
  if (!LINK_TTL[purpose]) throw new ApiError(400, 'Unknown link type.');
  const file = await lookup(kind)(user, homeworkId, attachmentId);
  if (purpose === 'stream' && !playableType(file)) throw new ApiError(400, 'This file cannot be played in the browser.');
  // Запись в базе есть, а файла нет — говорим об этом прямо, а не «формат не поддерживается».
  const where = await locateFile(file.storageName);
  if (!where) throw new ApiError(404, 'The file is no longer on the server. Ask the sender to upload it again.');
  if (where === 'cloud') {
    // Доступ уже проверен выше; браузер получает файл прямо из хранилища по подписанной ссылке.
    const contentType = purpose === 'stream' ? playableType(file) : purpose === 'open' ? viewableType(file) : null;
    return signedFileUrl(file.storageName, {
      name: file.name, contentType: contentType || 'application/octet-stream', inline: Boolean(contentType), expiresIn: TTL_SECONDS[purpose],
    });
  }
  const token = jwt.sign({ sub: user.id, homeworkId, attachmentId, purpose, kind }, linkSecret(), { expiresIn: LINK_TTL[purpose] });
  return `/api/files/${token}`;
}

export async function resolveAttachmentLink(token) {
  let payload;
  try {
    payload = jwt.verify(token, linkSecret());
  } catch {
    throw new ApiError(410, 'This download link has expired. Open the file again from the assignment.');
  }
  const user = await User.findById(payload.sub);
  if (!user) throw new ApiError(404, 'Attachment not found.');
  // Доступ проверяется заново: если ученика отвязали после выдачи ссылки, файл не отдаётся.
  const file = await lookup(payload.kind)(user.toSafeJSON(), payload.homeworkId, payload.attachmentId);
  return { ...file, purpose: LINK_TTL[payload.purpose] ? payload.purpose : 'download' };
}
