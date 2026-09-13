import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema({
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  homework: { type: mongoose.Schema.Types.ObjectId, ref: 'Homework', required: true },
  type: { type: String, enum: ['assigned', 'submitted', 'reviewed'], required: true },
  title: { type: String, required: true },
  message: { type: String, required: true },
  readAt: { type: Date, default: null },
  emailStatus: { type: String, enum: ['queued', 'sending', 'sent', 'failed'], default: 'queued' },
  attempts: { type: Number, default: 0 },
  nextAttemptAt: { type: Date, default: Date.now },
  lockedUntil: { type: Date, default: null },
}, { timestamps: true, autoCreate: false, autoIndex: false });

notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ homework: 1, type: 1 }, { unique: true });
notificationSchema.index({ emailStatus: 1, nextAttemptAt: 1 });

export const Notification = mongoose.model('Notification', notificationSchema);
