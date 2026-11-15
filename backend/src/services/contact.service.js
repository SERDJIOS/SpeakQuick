import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { ContactMessage } from '../models/ContactMessage.js';
import { Notification } from '../models/Notification.js';
import { ApiError } from '../utils/ApiError.js';
import { requireEmail, requireText } from '../utils/validation.js';
import { findDefaultTeacher } from './lesson-package.service.js';
import { publishWorkspaceUpdate } from './realtime.service.js';

const LOCALES = ['en', 'de', 'es', 'ru'];

// Вопрос с сайта: сохраняется и приходит преподавателю в кабинет и на почту; «Ответить» в письме пишет посетителю.
export async function submitContactMessage(values) {
  // Скрытое поле видят только боты: делаем вид, что всё отправлено, и ничего не сохраняем.
  if (typeof values.website === 'string' && values.website.trim()) return null;
  const name = requireText(values.name, 'Name', 80);
  if (name.length < 2) throw new ApiError(400, 'Name must contain at least 2 characters.');
  const email = requireEmail(values.email);
  const message = requireText(values.message, 'Message', 3000);
  const locale = LOCALES.includes(values.locale) ? values.locale : 'en';
  const teacher = await findDefaultTeacher();

  const saved = await mongoose.connection.transaction(async session => {
    const [contact] = await ContactMessage.create([{ name, email, message, locale, teacher: teacher._id }], { session });
    await Notification.create([{
      recipient: teacher._id, contactMessage: contact._id, type: 'contact_message', locale: 'ru', replyTo: email, emailTo: env.contactEmail || undefined,
      title: 'Новый вопрос с сайта',
      message: `${name} (${email}): ${message}`,
    }], { session });
    return contact;
  });
  publishWorkspaceUpdate([teacher.id]);
  return saved.id;
}
