import mongoose from 'mongoose';

export const STUDENT_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

const studentProfileSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  teachers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  // Заявка нового ученика скрыта: учитель её отклонил или сам убрал ученика из списка.
  requestDeclinedAt: { type: Date, default: null },
}, { timestamps: true, autoCreate: false, autoIndex: false });

studentProfileSchema.index({ teachers: 1 });

export const StudentProfile = mongoose.model('StudentProfile', studentProfileSchema);
