import mongoose from 'mongoose';

// Вопрос из формы в подвале сайта. Посетитель может быть без аккаунта, поэтому храним имя и почту для ответа.
const contactMessageSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
  message: { type: String, required: true, maxlength: 3000 },
  locale: { type: String, enum: ['en', 'de', 'es', 'ru'], default: 'en' },
  teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true, autoCreate: false, autoIndex: false });

contactMessageSchema.index({ teacher: 1, createdAt: -1 });

export const ContactMessage = mongoose.model('ContactMessage', contactMessageSchema);
