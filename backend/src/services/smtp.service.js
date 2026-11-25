import { resolve4 } from 'node:dns/promises';
import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

// Почта Gmail отвечает и по IPv6, но у бесплатного сервера Render нет выхода в IPv6 (ошибка ENETUNREACH).
// Поэтому подключаемся по IPv4-адресу почтового сервера, а имя оставляем для проверки сертификата.
export async function createSmtpTransport() {
  let host = env.smtpHost;
  try {
    const [address] = await resolve4(env.smtpHost);
    if (address) host = address;
  } catch {
    // Если IPv4-адрес не нашёлся, пробуем по имени — как раньше.
  }
  return nodemailer.createTransport({
    host,
    port: env.smtpPort,
    secure: env.smtpSecure,
    auth: { user: env.smtpUser, pass: env.smtpPass },
    tls: { servername: env.smtpHost },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
  });
}
