import mongoose from 'mongoose';

export const HOMEWORK_GRADES = ['excellent', 'good', 'needs_practice'];

export const homeworkSubmissionSchema = new mongoose.Schema({
  answer: { type: String, required: true, maxlength: 20000 },
  submittedAt: { type: Date, required: true },
  feedback: { type: String, maxlength: 10000 },
  grade: { type: String, enum: HOMEWORK_GRADES },
  reviewedAt: Date,
}, { _id: false });
