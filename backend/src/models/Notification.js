import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema({
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  // Уведомление относится либо к домашнему заданию, либо к абонементу (запись на пробный урок).
  homework: { type: mongoose.Schema.Types.ObjectId, ref: 'Homework' },
  lessonPackage: { type: mongoose.Schema.Types.ObjectId, ref: 'LessonPackage' },
  material: { type: mongoose.Schema.Types.ObjectId, ref: 'Material' },
  lesson: { type: mongoose.Schema.Types.ObjectId, ref: 'Lesson' },
  // Вопрос из формы на сайте; ответ на письмо уходит автору вопроса.
  contactMessage: { type: mongoose.Schema.Types.ObjectId, ref: 'ContactMessage' },
  replyTo: { type: String, maxlength: 254 },
  // Адрес письма, если он отличается от почты получателя в кабинете.
  emailTo: { type: String, maxlength: 254 },
  type: {
    type: String,
    enum: [
      'assigned', 'submitted', 'reviewed', 'homework_updated', 'material_shared',
      'trial_booked', 'trial_confirmed', 'course_booked', 'course_confirmed', 'contact_message',
      'lesson_scheduled', 'lesson_cancelled', 'lesson_completed', 'lesson_updated', 'lesson_missed',
      'student_linked', 'student_registered', 'package_added', 'payment_confirmed',
    ],
    required: true,
  },
  // Язык письма и текста — язык получателя.
  locale: { type: String, enum: ['en', 'de', 'es', 'ru'] },
  title: { type: String, required: true },
  message: { type: String, required: true },
  readAt: { type: Date, default: null },
  // Получатель убрал уведомление из кабинета; письмо при этом всё равно уходит.
  dismissedAt: { type: Date, default: null },
  emailStatus: { type: String, enum: ['queued', 'sending', 'sent', 'failed'], default: 'queued' },
  attempts: { type: Number, default: 0 },
  nextAttemptAt: { type: Date, default: Date.now },
  lockedUntil: { type: Date, default: null },
}, { timestamps: true, autoCreate: false, autoIndex: false });

notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ homework: 1, type: 1 }, { unique: true, partialFilterExpression: { homework: { $type: 'objectId' } } });
notificationSchema.index({ lessonPackage: 1, type: 1 }, { unique: true, partialFilterExpression: { lessonPackage: { $type: 'objectId' } } });
notificationSchema.index({ emailStatus: 1, nextAttemptAt: 1 });

export const Notification = mongoose.model('Notification', notificationSchema);
