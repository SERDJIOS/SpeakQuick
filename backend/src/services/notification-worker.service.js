import mongoose from 'mongoose';
import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { sendHomeworkEmail } from './homework-email.service.js';
import { publishWorkspaceUpdate } from './realtime.service.js';

const MAX_ATTEMPTS = 3;

export async function deliverPendingNotifications(sendEmail = sendHomeworkEmail) {
  if (mongoose.connection.readyState !== 1) return;
  for (let index = 0; index < 20; index += 1) {
    const now = new Date();
    const notification = await Notification.findOneAndUpdate({
      $or: [
        { emailStatus: 'queued', nextAttemptAt: { $lte: now } },
        { emailStatus: 'sending', lockedUntil: { $lte: now } },
      ],
    }, {
      $set: { emailStatus: 'sending', lockedUntil: new Date(Date.now() + 60000) },
      $inc: { attempts: 1 },
    }, { new: true, sort: { createdAt: 1 } });
    if (!notification) return;
    try {
      const recipient = await User.findById(notification.recipient);
      if (!recipient) throw new Error('Recipient no longer exists.');
      await sendEmail(notification, recipient);
      notification.emailStatus = 'sent';
    } catch {
      notification.emailStatus = notification.attempts >= MAX_ATTEMPTS ? 'failed' : 'queued';
      notification.nextAttemptAt = new Date(Date.now() + 30000 * notification.attempts);
      console.warn(`Homework email ${notification.id}: ${notification.emailStatus}`);
    }
    notification.lockedUntil = null;
    await notification.save();
    publishWorkspaceUpdate([notification.recipient.toString()]);
  }
}

export function startNotificationWorker() {
  let running;
  const tick = () => {
    if (running) return;
    running = deliverPendingNotifications()
      .catch(() => console.warn('Notification delivery paused; retrying shortly.'))
      .finally(() => { running = null; });
  };
  const timer = setInterval(tick, 2000);
  timer.unref();
  tick();
  return async () => { clearInterval(timer); await running; };
}
