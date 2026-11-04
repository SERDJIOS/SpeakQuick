import { randomUUID } from 'node:crypto';
import multer from 'multer';
import { env } from '../config/env.js';
import { HOMEWORK_UPLOAD_DIR } from '../config/uploads.js';

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, HOMEWORK_UPLOAD_DIR),
  // Случайное имя исключает коллизии и не раскрывает исходное имя файла в файловой системе.
  filename: (_req, _file, callback) => callback(null, randomUUID()),
});

// Принимается любой тип файла: видео, архивы, документы. Отдаётся он только как скачивание,
// поэтому браузер не исполняет содержимое. Ограничен лишь размер.
export const homeworkUpload = multer({
  storage,
  // Браузеры отправляют имя файла в UTF-8; без этого «Урок 1.mp4» сохранялся кракозябрами.
  defParamCharset: 'utf8',
  limits: { fileSize: env.uploadMaxMb * 1024 * 1024, files: 1 },
});
