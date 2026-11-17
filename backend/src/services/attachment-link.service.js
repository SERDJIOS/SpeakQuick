import { access } from 'node:fs/promises';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { getMaterialAttachment } from './materials.service.js';
import { getHomeworkAttachment } from './workspace.service.js';

// Файл бывает у домашнего задания и у материала: источник указан в ссылке.
const lookup = kind => (kind === 'material' ? getMaterialAttachment : getHomeworkAttachment);

// Отдельный ключ: ссылка на файл не может служить токеном входа, а токен входа — ссылкой.
const linkSecret = () => `${env.jwtSecret}:attachment-link`;
// Скачивание стартует сразу, а плеер обращается к файлу при каждой перемотке, поэтому живёт дольше.
const LINK_TTL = { download: '2m', stream: '6h' };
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

// Короткая ссылка позволяет браузеру скачать большой файл потоком прямо на диск,
// не загружая его в память вкладки, как это делает fetch().blob().
export async function createAttachmentLink(user, homeworkId, attachmentId, purpose = 'download', kind = 'homework') {
  if (!LINK_TTL[purpose]) throw new ApiError(400, 'Unknown link type.');
  const file = await lookup(kind)(user, homeworkId, attachmentId);
  // Запись в базе есть, а файла на диске нет — говорим об этом прямо, а не «формат не поддерживается».
  await access(file.path).catch(() => { throw new ApiError(404, 'The file is no longer on the server. Ask the teacher to upload it again.'); });
  if (purpose === 'stream' && !playableType(file)) throw new ApiError(400, 'This file cannot be played in the browser.');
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
  return { ...file, purpose: payload.purpose === 'stream' ? 'stream' : 'download' };
}
