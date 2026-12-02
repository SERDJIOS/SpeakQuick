import mongoose from 'mongoose';
import { fileAttachmentSchema } from './FileAttachment.js';

export const HOMEWORK_GRADES = ['excellent', 'good', 'needs_practice'];

export const homeworkSubmissionSchema = new mongoose.Schema({
  // Ответ — текст, файл (готовый документ, фото тетради) или и то и другое.
  answer: { type: String, default: '', maxlength: 20000 },
  attachment: { type: fileAttachmentSchema, default: undefined },
  submittedAt: { type: Date, required: true },
  feedback: { type: String, maxlength: 10000 },
  grade: { type: String, enum: HOMEWORK_GRADES },
  reviewedAt: Date,
}, { _id: false });
