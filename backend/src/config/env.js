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

export const env = {
  nodeEnv,
  isProduction,
  port: Number(optionalEnv('PORT', 5050)),
  mongoUri: isProduction ? requiredEnv('MONGODB_URI') : optionalEnv('MONGODB_URI', ''),
  clientUrl: optionalEnv('CLIENT_URL', 'http://localhost:5173'),
  jwtSecret: isProduction ? requiredEnv('JWT_SECRET') : optionalEnv('JWT_SECRET', 'dev_only_change_me'),
  jsonLimit: optionalEnv('JSON_LIMIT', '1mb'),
  rateLimitWindowMs: Number(optionalEnv('RATE_LIMIT_WINDOW_MS', 15 * 60 * 1000)),
  rateLimitMax: Number(optionalEnv('RATE_LIMIT_MAX', 300)),
  smtpHost: optionalEnv('SMTP_HOST', 'smtp.gmail.com'),
  smtpPort: Number(optionalEnv('SMTP_PORT', 465)),
  smtpSecure: optionalEnv('SMTP_SECURE', 'true') === 'true',
  smtpUser: optionalEnv('SMTP_USER', ''),
  smtpPass: optionalEnv('SMTP_PASS', ''),
  mailFrom: optionalEnv('MAIL_FROM', optionalEnv('SMTP_USER', '')),
};
