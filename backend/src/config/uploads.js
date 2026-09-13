import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Все материалы уроков хранятся отдельно от исходного кода и создаются при запуске сервера.
export const HOMEWORK_UPLOAD_DIR = fileURLToPath(new URL('../../uploads/homework/', import.meta.url));

mkdirSync(HOMEWORK_UPLOAD_DIR, { recursive: true });
