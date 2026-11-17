import mongoose from 'mongoose';

// Группа учеников одного учителя: задание, отправленное группе, получает каждый участник отдельно.
const studentGroupSchema = new mongoose.Schema({
  teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true, trim: true, maxlength: 80 },
  students: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
}, { timestamps: true, autoCreate: false, autoIndex: false });

studentGroupSchema.index({ teacher: 1, createdAt: 1 });

export const StudentGroup = mongoose.model('StudentGroup', studentGroupSchema);
