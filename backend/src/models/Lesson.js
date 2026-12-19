import mongoose from 'mongoose';

export const LESSON_STATUSES = ['scheduled', 'completed', 'cancelled'];

// Одно занятие связывает расписание учителя и ученика одной записью в MongoDB.
const lessonSchema = new mongoose.Schema({
  teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  startsAt: { type: Date, required: true },
  durationMinutes: { type: Number, required: true, min: 15, max: 240 },
  zoomUrl: { type: String, default: null, maxlength: 2048 },
  notes: { type: String, default: null, maxlength: 2000 },
  status: { type: String, enum: LESSON_STATUSES, default: 'scheduled' },
  // Проведённый урок помнит, с какого абонемента он списан; null — урок проведён без оплаты.
  package: { type: mongoose.Schema.Types.ObjectId, ref: 'LessonPackage', default: null },
  completedAt: { type: Date, default: null },
  // Ученик не пришёл: урок засчитан проведённым и списан с абонемента, но в календаре он зачёркнут.
  noShow: { type: Boolean, default: false },
}, { timestamps: true, autoCreate: false, autoIndex: false });

lessonSchema.index({ teacher: 1, startsAt: 1 });
lessonSchema.index({ student: 1, startsAt: 1 });

export const Lesson = mongoose.model('Lesson', lessonSchema);
