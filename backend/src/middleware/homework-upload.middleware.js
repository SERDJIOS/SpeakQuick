import { randomUUID } from 'node:crypto';
import multer from 'multer';
import { HOMEWORK_UPLOAD_DIR } from '../config/uploads.js';
import { ApiError } from '../utils/ApiError.js';

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, HOMEWORK_UPLOAD_DIR),
  // Случайное имя исключает коллизии и не раскрывает исходное имя файла в файловой системе.
  filename: (_req, _file, callback) => callback(null, randomUUID()),
});

export const homeworkUpload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    const allowed = /^(application|audio|image|text|video)\//.test(file.mimetype);
    callback(allowed ? null : new ApiError(400, 'This file type is not supported.'), allowed);
  },
});
