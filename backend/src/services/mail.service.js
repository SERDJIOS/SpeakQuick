import { env } from '../config/env.js';
import { createSmtpTransport } from './smtp.service.js';

const RESEND_URL = 'https://api.resend.com/emails';

const resendConfigured = () => Boolean(env.resendApiKey);

export const mailConfigured = () => resendConfigured() || Boolean(env.smtpUser && env.smtpPass);
export const mailSender = () => env.mailFrom || env.smtpUser;

// Одна точка отправки для всех писем сайта: через Resend по HTTPS, а без ключа — по SMTP (для работы на компьютере).
export async function sendMail(message, { fetchImpl = fetch } = {}) {
  if (resendConfigured()) {
    const response = await fetchImpl(RESEND_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.resendApiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: message.from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        html: message.html,
        ...(message.replyTo ? { reply_to: message.replyTo } : {}),
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.id) throw new Error(`Resend send failed: ${data.message || data.name || response.status}`);
    return { messageId: data.id, accepted: [message.to] };
  }
  const transporter = await createSmtpTransport();
  const info = await transporter.sendMail(message);
  if (!info.accepted?.length) throw new Error('SMTP did not accept the recipient.');
  return info;
}
