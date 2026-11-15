import mongoose from 'mongoose';
import { CATALOG_CURRENCY, COURSE_LANGUAGES, TRIAL_LESSON_PRICE } from '../config/course-catalog.js';
import { LessonPackage } from '../models/LessonPackage.js';
import { Notification } from '../models/Notification.js';
import { StudentProfile } from '../models/StudentProfile.js';
import { ApiError } from '../utils/ApiError.js';
import { findDefaultTeacher } from './lesson-package.service.js';
import { publishWorkspaceUpdate } from './realtime.service.js';

const LOCALES = ['en', 'de', 'es', 'ru'];
// Преподаватель получает письма на русском; ученик — на языке сайта, с которого записался.
const TEACHER_LOCALE = 'ru';

const TEXT = {
  en: {
    languages: { english: 'English', german: 'German', spanish: 'Spanish' },
    studentTitle: 'You are booked for a trial lesson',
    studentMessage: ({ language }) => `Your ${language} trial lesson is 50% off. Your teacher will contact you soon to agree on a time. The lesson is already in your workspace.`,
    teacherTitle: 'New trial lesson',
    teacherMessage: ({ name, email, language }) => `${name} (${email}) booked a ${language} trial lesson. Contact the student and schedule a time.`,
  },
  de: {
    languages: { english: 'Englisch', german: 'Deutsch', spanish: 'Spanisch' },
    studentTitle: 'Du bist für eine Probestunde angemeldet',
    studentMessage: ({ language }) => `Deine Probestunde ${language} kostet 50 % weniger. Deine Lehrkraft meldet sich bald, um einen Termin zu vereinbaren. Die Stunde ist schon in deinem Lernbereich.`,
    teacherTitle: 'Neue Probestunde',
    teacherMessage: ({ name, email, language }) => `${name} (${email}) hat eine Probestunde ${language} gebucht. Bitte Kontakt aufnehmen und einen Termin festlegen.`,
  },
  es: {
    languages: { english: 'inglés', german: 'alemán', spanish: 'español' },
    studentTitle: 'Tienes reservada una clase de prueba',
    studentMessage: ({ language }) => `Tu clase de prueba de ${language} tiene un 50 % de descuento. Tu profesor te contactará pronto para acordar la hora. La clase ya está en tu espacio.`,
    teacherTitle: 'Nueva clase de prueba',
    teacherMessage: ({ name, email, language }) => `${name} (${email}) reservó una clase de prueba de ${language}. Contacta con el estudiante y fija la hora.`,
  },
  ru: {
    languages: { english: 'английский', german: 'немецкий', spanish: 'испанский' },
    studentTitle: 'Вы записаны на пробное занятие',
    studentMessage: ({ language }) => `Пробный урок (${language}) со скидкой 50% уже в вашем кабинете. Преподаватель скоро свяжется с вами, чтобы назначить время.`,
    teacherTitle: 'Новое пробное занятие',
    teacherMessage: ({ name, email, language }) => `${name} (${email}) записывается на пробное занятие, язык: ${language}. Свяжитесь с учеником и назначьте время.`,
  },
};

// Проверяем запрос до создания аккаунта, чтобы ошибка в форме не оставляла полузарегистрированного ученика.
export function readTrialRequest(values) {
  if (!COURSE_LANGUAGES.includes(values.language)) throw new ApiError(400, 'Select the language for your trial lesson.');
  return { language: values.language, locale: LOCALES.includes(values.locale) ? values.locale : 'en' };
}

// Пробный урок: связь с преподавателем, абонемент на 1 урок за полцены и два уведомления (они же письма).
// Вызывается внутри транзакции, поэтому всё сохраняется вместе или не сохраняется вовсе.
export async function createTrial(student, teacher, { language, locale }, session) {
  await StudentProfile.updateOne({ student: student._id }, { $addToSet: { teachers: teacher._id } }, { upsert: true, session });
  let lessonPackage;
  try {
    [lessonPackage] = await LessonPackage.create([{
      teacher: teacher._id, student: student._id, lessonsTotal: 1, price: TRIAL_LESSON_PRICE,
      currency: CATALOG_CURRENCY, source: 'trial', course: { language },
    }], { session });
  } catch (error) {
    if (error?.code === 11000) throw new ApiError(409, 'You have already booked a trial lesson.');
    throw error;
  }
  const studentText = TEXT[locale];
  const teacherText = TEXT[TEACHER_LOCALE];
  await Notification.create([
    {
      recipient: student._id, lessonPackage: lessonPackage._id, type: 'trial_confirmed', locale,
      title: studentText.studentTitle, message: studentText.studentMessage({ language: studentText.languages[language] }),
    },
    {
      recipient: teacher._id, lessonPackage: lessonPackage._id, type: 'trial_booked', locale: TEACHER_LOCALE,
      title: teacherText.teacherTitle,
      message: teacherText.teacherMessage({ name: student.name, email: student.email, language: teacherText.languages[language] }),
    },
  ], { session, ordered: true });
  return lessonPackage;
}

// Уже зарегистрированный ученик записывается на пробный урок из кабинета или с главной.
export async function bookTrialForStudent(student, values) {
  const request = readTrialRequest(values);
  const teacher = await findDefaultTeacher();
  const studentDoc = { _id: new mongoose.Types.ObjectId(student.id), name: student.name, email: student.email };
  const lessonPackage = await mongoose.connection.transaction(session => createTrial(studentDoc, teacher, request, session));
  publishWorkspaceUpdate([teacher.id, student.id]);
  return lessonPackage.id;
}
