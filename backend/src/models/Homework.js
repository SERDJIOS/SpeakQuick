import mongoose from 'mongoose';
import { homeworkSubmissionSchema } from './HomeworkSubmission.js';

export const HOMEWORK_STATUSES = ['assigned', 'submitted', 'reviewed'];
export const HOMEWORK_TYPES = ['homework', 'classwork'];

// Метаданные файла хранятся в MongoDB, а само содержимое остаётся в закрытой папке сервера.
export const homeworkAttachmentSchema = new mongoose.Schema({
  storageName: { type: String, required: true },
  originalName: { type: String, required: true, maxlength: 255 },
  mimeType: { type: String, required: true, maxlength: 160 },
  size: { type: Number, required: true, min: 0 },
}, { _id: true });

const homeworkSchema = new mongoose.Schema({
  teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  workType: { type: String, enum: HOMEWORK_TYPES, default: 'homework' },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  instructions: { type: String, required: true, maxlength: 10000 },
  dueAt: { type: Date, default: null },
  resourceUrl: { type: String, default: null, maxlength: 2048 },
  zoomUrl: { type: String, default: null, maxlength: 2048 },
  attachment: { type: homeworkAttachmentSchema, default: undefined },
  status: { type: String, enum: HOMEWORK_STATUSES, default: 'assigned' },
  submission: { type: homeworkSubmissionSchema, default: undefined },
}, { timestamps: true, autoCreate: false, autoIndex: false });

homeworkSchema.index({ teacher: 1, createdAt: -1 });
homeworkSchema.index({ student: 1, createdAt: -1 });

export const Homework = mongoose.model('Homework', homeworkSchema);
