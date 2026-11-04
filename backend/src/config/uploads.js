import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './env.js';

// Все материалы уроков хранятся отдельно от исходного кода и создаются при запуске сервера.
// UPLOAD_DIR позволяет тестам и временным стендам писать в свою папку, не трогая настоящие файлы.
export const HOMEWORK_UPLOAD_DIR = env.uploadDir
  ? resolve(env.uploadDir, 'homework')
  : fileURLToPath(new URL('../../uploads/homework/', import.meta.url));

mkdirSync(HOMEWORK_UPLOAD_DIR, { recursive: true });
