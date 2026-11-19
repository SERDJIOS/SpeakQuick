import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { notificationText } from './notification-texts.js';

// Уведомление в кабинете и письмо (его отправляет фоновый отправщик) на языке получателя.
// Создаётся в той же транзакции, что и само действие, поэтому не теряется и не дублируется.
export async function queueNotification({ recipient, type, refs = {}, values = {}, session }) {
  const user = await User.findById(recipient).select('role locale timeZone').session(session ?? null).lean();
  if (!user) return null;
  const { title, message, locale } = notificationText(type, user, values);
  const [created] = await Notification.create([{ recipient: user._id, type, title, message, locale, ...refs }], { session });
  return created;
}
