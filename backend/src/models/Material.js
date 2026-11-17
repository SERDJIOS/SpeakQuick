import mongoose from 'mongoose';
import { homeworkAttachmentSchema } from './Homework.js';

// Материал от учителя — файл, ссылка или запись урока с комментарием. В отличие от домашнего задания
// на него не нужно отвечать: у него нет срока, ответа и проверки. Группе — по копии каждому участнику.
const materialSchema = new mongoose.Schema({
  teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  note: { type: String, default: null, maxlength: 2000 },
  resourceUrl: { type: String, default: null, maxlength: 2048 },
  zoomUrl: { type: String, default: null, maxlength: 2048 },
  attachment: { type: homeworkAttachmentSchema, default: undefined },
  // Название группы на момент отправки, чтобы учитель видел, кому ушёл материал.
  groupName: { type: String, default: null, maxlength: 80 },
}, { timestamps: true, autoCreate: false, autoIndex: false });

materialSchema.index({ student: 1, createdAt: -1 });
materialSchema.index({ teacher: 1, createdAt: -1 });

export const Material = mongoose.model('Material', materialSchema);
