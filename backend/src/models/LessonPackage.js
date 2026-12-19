import mongoose from 'mongoose';
import { COURSE_FORMATS, COURSE_LANGUAGES, COURSE_LEVELS, COURSE_TRACKS } from '../config/course-catalog.js';

export const PACKAGE_STATUSES = ['pending', 'paid'];
export const PACKAGE_CURRENCIES = ['EUR', 'USD', 'GBP', 'RUB'];
export const PACKAGE_SOURCES = ['teacher', 'purchase', 'trial'];

// Абонемент — пакет уроков между одним учителем и одним учеником; проведённые уроки списываются с него по одному.
const lessonPackageSchema = new mongoose.Schema({
  teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  lessonsTotal: { type: Number, required: true, min: 1, max: 200 },
  lessonsUsed: { type: Number, default: 0, min: 0 },
  price: { type: Number, default: null, min: 0, max: 1000000 },
  currency: { type: String, enum: PACKAGE_CURRENCIES, default: 'EUR' },
  status: { type: String, enum: PACKAGE_STATUSES, default: 'pending' },
  paidAt: { type: Date, default: null },
  // Учитель закрыл абонемент вручную: оставшиеся уроки засчитаны, даже если их не отмечали в календаре.
  finishedAt: { type: Date, default: null },
  note: { type: String, default: null, maxlength: 200 },
  // Учитель удалил абонемент: он больше нигде не показывается и не входит в баланс. Запись остаётся
  // скрытой, чтобы уроки в календаре не стали «неоплаченными» и пробный урок нельзя было взять второй раз.
  deletedAt: { type: Date, default: null },
  // Абонемент, на который записались с сайта, помнит курс; созданный учителем вручную — нет.
  source: { type: String, enum: PACKAGE_SOURCES, default: 'teacher' },
  course: {
    type: new mongoose.Schema({
      language: { type: String, enum: COURSE_LANGUAGES, required: true },
      // У пробного урока уровень ещё неизвестен — его определяют на самом уроке.
      level: { type: String, enum: COURSE_LEVELS },
      // Курс со страницы курсов: ступень (a1, a2, b1) или формат (pair, group).
      track: { type: String, enum: Object.keys(COURSE_TRACKS) },
      format: { type: String, enum: Object.keys(COURSE_FORMATS) },
    }, { _id: false }),
    default: undefined,
  },
}, { timestamps: true, autoCreate: false, autoIndex: false });

lessonPackageSchema.index({ teacher: 1, student: 1, paidAt: 1 });
lessonPackageSchema.index({ student: 1, createdAt: -1 });
// Пробный урок со скидкой — один на ученика за всё время.
lessonPackageSchema.index({ student: 1 }, { unique: true, name: 'one_trial_per_student', partialFilterExpression: { source: 'trial' } });

export const LessonPackage = mongoose.model('LessonPackage', lessonPackageSchema);
