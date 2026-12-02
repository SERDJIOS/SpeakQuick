import dotenv from 'dotenv';

dotenv.config();

const optionalEnv = (key, fallback) => process.env[key] || fallback;
const requiredEnv = (key) => {
  const value = process.env[key];

  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }

  return value;
};

const nodeEnv = optionalEnv('NODE_ENV', 'development');
const isProduction = nodeEnv === 'production';
// Хранилище файлов Cloudflare R2. Адрес S3 API из настроек бакета часто копируют вместе с именем бакета
// (https://<id>.r2.cloudflarestorage.com/<bucket>) — так тоже работает.
function storageConfig() {
  const raw = optionalEnv('R2_ENDPOINT', '').trim();
  let endpoint = '';
  let bucketFromUrl = '';
  if (raw) {
    const url = new URL(raw);
    endpoint = url.origin;
    bucketFromUrl = url.pathname.split('/').filter(Boolean)[0] || '';
  }
  return {
    endpoint,
    bucket: optionalEnv('R2_BUCKET', bucketFromUrl).trim(),
    accessKeyId: optionalEnv('R2_ACCESS_KEY_ID', '').trim(),
    secretAccessKey: optionalEnv('R2_SECRET_ACCESS_KEY', '').trim(),
    // Потолок хранилища: бесплатно 10 ГБ, по умолчанию 9 ГБ (в двоичных ГБ — это меньше 10 «десятичных»).
    limitBytes: Number(optionalEnv('R2_LIMIT_GB', 9)) * 1024 ** 3,
  };
}

const clientOrigins = optionalEnv('CLIENT_URL', 'http://localhost:5173').split(',').map(url => url.trim().replace(/\/$/, '')).filter(Boolean);

export const env = {
  nodeEnv,
  isProduction,
  port: Number(optionalEnv('PORT', 5050)),
  mongoUri: isProduction ? requiredEnv('MONGODB_URI') : optionalEnv('MONGODB_URI', ''),
  // CLIENT_URL может перечислять адреса через запятую: первый идёт в письма, все — в CORS.
  clientOrigins,
  clientUrl: clientOrigins[0],
  jwtSecret: isProduction ? requiredEnv('JWT_SECRET') : optionalEnv('JWT_SECRET', 'dev_only_change_me'),
  jsonLimit: optionalEnv('JSON_LIMIT', '1mb'),
  // Материалы уроков — видео и архивы, поэтому лимит большой и настраивается без правки кода.
  uploadMaxMb: Number(optionalEnv('UPLOAD_MAX_MB', 5120)),
  uploadDir: optionalEnv('UPLOAD_DIR', ''),
  storage: storageConfig(),
  // Все заказы абонементов с главной получает этот учитель; без настройки — самый первый аккаунт учителя.
  defaultTeacherEmail: optionalEnv('DEFAULT_TEACHER_EMAIL', '').toLowerCase(),
  rateLimitWindowMs: Number(optionalEnv('RATE_LIMIT_WINDOW_MS', 15 * 60 * 1000)),
  rateLimitMax: Number(optionalEnv('RATE_LIMIT_MAX', 300)),
  // Куда приходят вопросы из формы на сайте (письмом). Уведомление в кабинете получает учитель по умолчанию.
  contactEmail: optionalEnv('CONTACT_EMAIL', 'katetemnikova.ka@gmail.com').toLowerCase(),
  contactRateLimitMax: Number(optionalEnv('CONTACT_RATE_LIMIT_MAX', 5)),
  smtpHost: optionalEnv('SMTP_HOST', 'smtp.gmail.com'),
  smtpPort: Number(optionalEnv('SMTP_PORT', 465)),
  smtpSecure: optionalEnv('SMTP_SECURE', 'true') === 'true',
  smtpUser: optionalEnv('SMTP_USER', ''),
  smtpPass: optionalEnv('SMTP_PASS', ''),
  mailFrom: optionalEnv('MAIL_FROM', optionalEnv('SMTP_USER', '')),
  // Отправка через Resend (по HTTPS): бесплатный Render закрывает почтовые порты, а HTTPS — нет.
  // Если ключ задан, письма уходят через Resend от адреса MAIL_FROM на домене speakquick.online; иначе — по SMTP.
  resendApiKey: optionalEnv('RESEND_API_KEY', ''),
  // Письма из очереди уведомлений рассылает только сервер сайта (Render). Копия на компьютере
  // подключена к той же базе и иначе перехватывала бы письма со ссылками на localhost.
  emailWorker: optionalEnv('EMAIL_WORKER', isProduction ? 'on' : 'off') === 'on',
};
