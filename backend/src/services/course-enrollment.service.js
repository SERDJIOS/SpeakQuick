import mongoose from 'mongoose';
import { COURSE_TRACKS, findCourse } from '../config/course-catalog.js';
import { LessonPackage } from '../models/LessonPackage.js';
import { Notification } from '../models/Notification.js';
import { StudentProfile } from '../models/StudentProfile.js';
import { ApiError } from '../utils/ApiError.js';
import { findDefaultTeacher } from './lesson-package.service.js';
import { publishWorkspaceUpdate } from './realtime.service.js';

const LOCALES = ['en', 'de', 'es', 'ru'];
// Преподаватель получает письма на русском; ученик — на языке сайта, с которого записался.
const TEACHER_LOCALE = 'ru';
// Не больше трёх неоплаченных записей на курсы подряд.
const MAX_OPEN_ORDERS = 3;

const LANGUAGES = {
  en: { english: 'English', german: 'German', spanish: 'Spanish' },
  de: { english: 'Englisch', german: 'Deutsch', spanish: 'Spanisch' },
  es: { english: 'Inglés', german: 'Alemán', spanish: 'Español' },
  ru: { english: 'Английский', german: 'Немецкий', spanish: 'Испанский' },
};
const FORMAT_NAMES = {
  en: { pair: 'pair lessons', group: 'group lessons' },
  de: { pair: 'Unterricht zu zweit', group: 'Gruppenunterricht' },
  es: { pair: 'clases en pareja', group: 'clases en grupo' },
  ru: { pair: 'парные занятия', group: 'групповые занятия' },
};
const LESSON_WORDS = {
  en: { one: 'lesson', other: 'lessons' },
  de: { one: 'Lektion', other: 'Lektionen' },
  es: { one: 'clase', other: 'clases' },
  ru: { one: 'урок', few: 'урока', many: 'уроков', other: 'урока' },
};

const lessonsText = (locale, count) => `${count} ${LESSON_WORDS[locale][new Intl.PluralRules(locale).select(count)] || LESSON_WORDS[locale].other}`;
const priceText = (locale, price, currency) => new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(price);
// «Немецкий A1 → A1.1 + A1.2» или «Немецкий, парные занятия».
const courseName = (locale, course) => {
  const language = LANGUAGES[locale][course.language];
  return course.track ? `${language} ${COURSE_TRACKS[course.track].range}` : `${language}, ${FORMAT_NAMES[locale][course.format]}`;
};

const TEXT = {
  en: {
    studentTitle: 'You are enrolled in a course',
    studentMessage: ({ course, lessons, price }) => `The course "${course}" is in your workspace: ${lessons}, ${price}, awaiting payment. Your teacher will contact you about payment and the schedule.`,
  },
  de: {
    studentTitle: 'Du bist für einen Kurs angemeldet',
    studentMessage: ({ course, lessons, price }) => `Der Kurs „${course}“ ist in deinem Lernbereich: ${lessons}, ${price}, Zahlung ausstehend. Deine Lehrkraft meldet sich wegen Zahlung und Terminen.`,
  },
  es: {
    studentTitle: 'Estás inscrito en un curso',
    studentMessage: ({ course, lessons, price }) => `El curso «${course}» ya está en tu espacio: ${lessons}, ${price}, pendiente de pago. Tu profesor te contactará para el pago y el horario.`,
  },
  ru: {
    studentTitle: 'Вы записаны на курс',
    studentMessage: ({ course, lessons, price }) => `Курс «${course}» уже в вашем кабинете: ${lessons}, ${price}, ждёт оплаты. Преподаватель свяжется с вами, чтобы договориться об оплате и расписании.`,
    teacherTitle: 'Новая запись на курс',
    teacherMessage: ({ name, email, course, lessons, price }) => `${name} (${email}) записывается на курс «${course}»: ${lessons}, ${price}. Свяжитесь с учеником, чтобы договориться об оплате и расписании.`,
  },
};

// Проверяем курс до создания аккаунта, чтобы ошибка в запросе не оставляла полузарегистрированного ученика.
export function readCourseRequest(values) {
  const offer = findCourse(values.language, { track: values.track, format: values.format });
  if (!offer) throw new ApiError(400, 'Select a course from the list.');
  return { offer, locale: LOCALES.includes(values.locale) ? values.locale : 'en' };
}

// Запись на курс: связь с преподавателем, неоплаченный абонемент по цене каталога и два уведомления (они же письма).
// Вызывается внутри транзакции, поэтому всё сохраняется вместе или не сохраняется вовсе.
export async function createCourseEnrollment(student, teacher, { offer, locale }, session) {
  await StudentProfile.updateOne({ student: student._id }, { $addToSet: { teachers: teacher._id } }, { upsert: true, session });
  const [lessonPackage] = await LessonPackage.create([{
    teacher: teacher._id, student: student._id, lessonsTotal: offer.lessons, price: offer.price,
    currency: offer.currency, source: 'purchase', course: offer.course,
  }], { session });
  const words = target => ({
    course: courseName(target, offer.course), lessons: lessonsText(target, offer.lessons), price: priceText(target, offer.price, offer.currency),
  });
  await Notification.create([
    {
      recipient: student._id, lessonPackage: lessonPackage._id, type: 'course_confirmed', locale,
      title: TEXT[locale].studentTitle, message: TEXT[locale].studentMessage(words(locale)),
    },
    {
      recipient: teacher._id, lessonPackage: lessonPackage._id, type: 'course_booked', locale: TEACHER_LOCALE,
      title: TEXT[TEACHER_LOCALE].teacherTitle,
      message: TEXT[TEACHER_LOCALE].teacherMessage({ name: student.name, email: student.email, ...words(TEACHER_LOCALE) }),
    },
  ], { session, ordered: true });
  return lessonPackage;
}

// Уже зарегистрированный ученик записывается на курс со страницы курса.
export async function enrollStudent(student, values) {
  const request = readCourseRequest(values);
  const openOrders = await LessonPackage.countDocuments({ student: student.id, source: 'purchase', status: 'pending', deletedAt: null });
  if (openOrders >= MAX_OPEN_ORDERS) {
    throw new ApiError(409, 'You already have unpaid orders. Pay for them or contact your teacher before ordering more.');
  }
  const teacher = await findDefaultTeacher();
  const studentDoc = { _id: new mongoose.Types.ObjectId(student.id), name: student.name, email: student.email };
  const lessonPackage = await mongoose.connection.transaction(session => createCourseEnrollment(studentDoc, teacher, request, session));
  publishWorkspaceUpdate([teacher.id, student.id]);
  return lessonPackage.id;
}
