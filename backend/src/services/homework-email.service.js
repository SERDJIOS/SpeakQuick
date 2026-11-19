import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let transporter;
const WORKSPACE_BUTTON = { en: 'Open your workspace', de: 'Lernbereich öffnen', es: 'Abrir mi espacio', ru: 'Открыть кабинет' };
const HOMEWORK_BUTTON = { en: 'Open homework', de: 'Aufgabe öffnen', es: 'Abrir la tarea', ru: 'Открыть задание' };
const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);

export function buildHomeworkEmail(notification, recipient) {
  const route = recipient.role === 'student' ? 'student' : 'teacher';
  const url = new URL(`/${route}`, env.clientUrl);
  if (notification.homework) url.searchParams.set('homework', notification.homework.toString());
  const workspaceLabel = WORKSPACE_BUTTON[notification.locale] || WORKSPACE_BUTTON.en;
  const buttonLabel = notification.homework ? HOMEWORK_BUTTON[notification.locale] || HOMEWORK_BUTTON.en : workspaceLabel;
  const button = escapeHtml(buttonLabel);
  const title = escapeHtml(notification.title);
  const message = escapeHtml(notification.message);
  const link = escapeHtml(url.toString());
  return {
    from: env.mailFrom || env.smtpUser,
    to: notification.emailTo || recipient.email,
    ...(notification.replyTo ? { replyTo: notification.replyTo } : {}),
    subject: `SpeakQuick: ${notification.title}`,
    text: `${notification.title}\n\n${notification.message}\n\n${buttonLabel}:\n${url}`,
    html: `<!doctype html><html><body style="margin:0;background:#f3f6fa;font-family:Arial,sans-serif;color:#10231e;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border:1px solid #d9e2eb;border-radius:8px;">
      <tr><td style="padding:28px;"><p style="margin:0 0 24px;color:#0a7b55;font-size:18px;font-weight:bold;">SpeakQuick</p>
      <h1 style="font-size:26px;line-height:1.25;margin:0 0 16px;">${title}</h1>
      <p style="font-size:16px;line-height:1.6;overflow-wrap:anywhere;">${message}</p>
      <a href="${link}" style="display:inline-block;padding:14px 22px;margin:16px 0;background:#10231e;border-radius:8px;color:#fff;text-decoration:none;">${button}</a>
      <p style="font-size:12px;line-height:1.6;color:#65747d;word-break:break-all;">${link}</p>
      </td></tr></table></td></tr></table></body></html>`,
  };
}

export async function sendHomeworkEmail(notification, recipient) {
  if (!env.smtpUser || !env.smtpPass) throw new Error('SMTP is not configured.');
  transporter ||= nodemailer.createTransport({
    host: env.smtpHost, port: env.smtpPort, secure: env.smtpSecure,
    auth: { user: env.smtpUser, pass: env.smtpPass },
    connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 10000,
  });
  const info = await transporter.sendMail(buildHomeworkEmail(notification, recipient));
  if (!info.accepted?.length) throw new Error('SMTP did not accept the recipient.');
  return info;
}
