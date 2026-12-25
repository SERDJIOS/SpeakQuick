import mongoose from 'mongoose';
import { COURSE_LANGUAGES } from '../config/course-catalog.js';

// Уровень ученика: курс, как на сайте (A1 = A1.1 + A1.2), или одна его часть — если ученик пришёл,
// например, сразу на вторую половину курса (B1.2).
const COURSES = ['A1', 'A2', 'B1', 'B2', 'C1'];
export const STUDENT_LEVELS = COURSES.flatMap(course => [course, `${course}.1`, `${course}.2`]);
// A0, выбранный раньше, — это начало курса A1.
const EARLIER_LEVELS = ['A0'];
export const studentLevel = level => (level === 'A0' ? 'A1' : STUDENT_LEVELS.includes(level) ? level : null);
// Уроки курса — как на страницах курсов на сайте; уроки части — среднее по немецкому и английскому.
export const COURSE_LESSONS = { A1: 32, A2: 32, B1: 46, B2: 54, C1: 74 };
export const LEVEL_LESSONS = {
  ...COURSE_LESSONS,
  'A1.1': 16, 'A1.2': 16, 'A2.1': 17, 'A2.2': 17, 'B1.1': 23, 'B1.2': 23,
  'B2.1': 27, 'B2.2': 27, 'C1.1': 37, 'C1.2': 37,
};
// После курса и после второй части — следующий курс (B1, B1.2 → B2); после первой части — вторая (B1.1 → B1.2).
export const nextStudentLevel = value => {
  const level = studentLevel(value);
  if (!level) return null;
  const [course, part] = level.split('.');
  if (part === '1') return `${course}.2`;
  return COURSES[COURSES.indexOf(course) + 1] ?? null;
};
export const plannedLessons = value => LEVEL_LESSONS[studentLevel(value)] ?? null;

const studentProfileSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  teachers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  // Заявка нового ученика скрыта: учитель её отклонил или сам убрал ученика из списка.
  requestDeclinedAt: { type: Date, default: null },
  // Уровень ставит учитель. Пока ученика не переводили на следующий уровень, считается вся история.
  level: { type: String, enum: [...STUDENT_LEVELS, ...EARLIER_LEVELS, null], default: null },
  // Сколько уроков было проведено к переходу на текущий уровень: уроки уровня = проведено сейчас − levelBase.
  levelBase: { type: Number, default: 0, min: 0 },
  // Язык, которым занимается ученик. Пока учитель его не выбрал, берётся из курса, на который ученик записался.
  language: { type: String, enum: [...COURSE_LANGUAGES, null], default: null },
}, { timestamps: true, autoCreate: false, autoIndex: false });

studentProfileSchema.index({ teachers: 1 });

export const StudentProfile = mongoose.model('StudentProfile', studentProfileSchema);
