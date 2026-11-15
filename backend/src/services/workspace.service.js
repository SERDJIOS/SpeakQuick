import mongoose from 'mongoose';
import { join } from 'node:path';
import { HOMEWORK_UPLOAD_DIR } from '../config/uploads.js';
import { Homework, HOMEWORK_TYPES } from '../models/Homework.js';
import { HOMEWORK_GRADES } from '../models/HomeworkSubmission.js';
import { Lesson, LESSON_STATUSES } from '../models/Lesson.js';
import { LessonPackage } from '../models/LessonPackage.js';
import { ContactMessage } from '../models/ContactMessage.js';
import { Notification } from '../models/Notification.js';
import { StudentProfile } from '../models/StudentProfile.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { optionalHttpUrl, requireEmail, requireObjectId, requireText } from '../utils/validation.js';
import { consumeLesson, getBalances } from './lesson-package.service.js';
import { publishWorkspaceUpdate } from './realtime.service.js';

const isTeacher = user => ['teacher', 'admin'].includes(user.role);
const ownerFilter = user => ({ [isTeacher(user) ? 'teacher' : 'student']: user.id });
const person = user => user ? ({ id: user._id.toString(), name: user.name, email: user.email, avatarVersion: user.avatarVersion ?? null }) : null;
// Оба кабинета получают одинаковую запись занятия, меняется только отображаемый собеседник.
const lessonView = item => ({
  id: item._id.toString(), startsAt: item.startsAt, durationMinutes: item.durationMinutes,
  zoomUrl: item.zoomUrl || null, notes: item.notes || null, status: item.status,
  teacher: person(item.teacher), student: person(item.student),
  paidFromPackage: item.status === 'completed' ? Boolean(item.package) : null,
});
// Урок, который уже идёт, остаётся в ленте до своего окончания.
const LONGEST_LESSON_MS = 240 * 60000;
const CALENDAR_MAX_DAYS = 62;

export async function initializeWorkspace() {
  // Transactions need collections and unique indexes before the first write.
  await Promise.all([Homework, Lesson, LessonPackage, Notification, StudentProfile, ContactMessage].map(async model => {
    await model.createCollection();
    if (model === Notification) await dropLegacyNotificationIndex();
    await model.createIndexes();
  }));
}

// Раньше уникальный индекс {homework, type} действовал на все уведомления, и уведомления без домашнего
// задания (запись на пробный урок) конфликтовали бы друг с другом. Новый индекс — частичный, с тем же именем,
// поэтому старый удаляем один раз; данные уведомлений при этом не меняются.
async function dropLegacyNotificationIndex() {
  const indexes = await Notification.collection.indexes();
  const legacy = indexes.find(index => index.name === 'homework_1_type_1' && !index.partialFilterExpression);
  if (legacy) await Notification.collection.dropIndex(legacy.name);
}

export async function getWorkspace(user) {
  const now = new Date();
  const [homework, lessons, awaitingClose, notifications, unreadCount, profiles] = await Promise.all([
    Homework.find(ownerFilter(user)).populate('teacher student', 'name email avatarVersion').sort({ createdAt: -1 }).lean(),
    // Лента показывает только предстоящие и идущие уроки; вся история доступна в календаре.
    Lesson.find({ ...ownerFilter(user), status: 'scheduled', startsAt: { $gte: new Date(now.getTime() - LONGEST_LESSON_MS) } })
      .populate('teacher student', 'name email avatarVersion').sort({ startsAt: 1 }).limit(100).lean(),
    // Прошедший, но не отмеченный урок ещё не списан с абонемента — учителю нужно его закрыть.
    Lesson.countDocuments({
      ...ownerFilter(user), status: 'scheduled',
      $expr: { $lt: [{ $add: ['$startsAt', { $multiply: ['$durationMinutes', 60000] }] }, now] },
    }),
    Notification.find({ recipient: user.id }).sort({ createdAt: -1 }).limit(30).lean(),
    Notification.countDocuments({ recipient: user.id, readAt: null }),
    StudentProfile.find(isTeacher(user) ? { teachers: user.id } : { student: user.id })
      .populate(isTeacher(user) ? 'student' : 'teachers', 'name email avatarVersion').lean(),
  ]);
  const contacts = (isTeacher(user) ? profiles.map(profile => profile.student) : profiles.flatMap(profile => profile.teachers))
    .filter(Boolean).map(person);
  const balances = await getBalances(user, isTeacher(user), contacts);
  return {
    homework: homework.map(item => ({
      id: item._id.toString(), title: item.title, instructions: item.instructions,
      workType: item.workType || 'homework', status: item.status, dueAt: item.dueAt, createdAt: item.createdAt,
      resourceUrl: item.resourceUrl || null, zoomUrl: item.zoomUrl || null,
      teacher: person(item.teacher), student: person(item.student), submission: item.submission || null,
      attachment: item.attachment ? {
        id: item.attachment._id.toString(), name: item.attachment.originalName,
        mimeType: item.attachment.mimeType, size: item.attachment.size,
      } : null,
    })),
    contacts,
    lessons: lessons
      .filter(item => item.startsAt.getTime() + item.durationMinutes * 60000 > now.getTime())
      .map(lessonView),
    balances,
    // Остаток — оплаченные, но ещё не проведённые уроки по всем абонементам.
    lessonsRemaining: balances.reduce((sum, balance) => sum + balance.remaining, 0),
    lessonsScheduled: balances.reduce((sum, balance) => sum + balance.scheduled, 0),
    lessonsAwaitingClose: awaitingClose,
    notifications: notifications.map(item => ({
      id: item._id.toString(), type: item.type, homeworkId: item.homework ? item.homework.toString() : null, title: item.title,
      message: item.message, readAt: item.readAt, createdAt: item.createdAt, emailStatus: item.emailStatus,
    })),
    unreadCount,
  };
}

export async function createLesson(teacher, values) {
  const studentId = requireObjectId(values.studentId);
  if (typeof values.startsAt !== 'string' || !Number.isFinite(Date.parse(values.startsAt))) {
    throw new ApiError(400, 'Select a valid lesson date and time.');
  }
  const startsAt = new Date(values.startsAt);
  if (startsAt <= new Date()) throw new ApiError(400, 'Lesson must start in the future.');

  const durationMinutes = Number(values.durationMinutes);
  if (!Number.isInteger(durationMinutes) || durationMinutes < 15 || durationMinutes > 240) {
    throw new ApiError(400, 'Lesson duration must be between 15 and 240 minutes.');
  }
  const zoomUrl = optionalHttpUrl(values.zoomUrl, 'Zoom link');
  const notes = values.notes == null || values.notes === '' ? null : requireText(values.notes, 'Lesson note', 2000);
  const linked = await StudentProfile.exists({ student: studentId, teachers: teacher.id });
  if (!linked) throw new ApiError(403, 'Schedule lessons only with a student linked to your account.');

  // Проверяем пересечение для обоих участников, чтобы календарь не содержал двойных бронирований.
  const endsAt = new Date(startsAt.getTime() + durationMinutes * 60000);
  const possibleConflicts = await Lesson.find({
    status: 'scheduled',
    startsAt: { $lt: endsAt },
    $or: [{ teacher: teacher.id }, { student: studentId }],
  }).lean();
  const conflict = possibleConflicts.some(item => (
    new Date(item.startsAt).getTime() + item.durationMinutes * 60000 > startsAt.getTime()
  ));
  if (conflict) throw new ApiError(409, 'This time overlaps another scheduled lesson.');

  const lesson = await Lesson.create({ teacher: teacher.id, student: studentId, startsAt, durationMinutes, zoomUrl, notes });
  publishWorkspaceUpdate([teacher.id, studentId]);
  return lesson.id;
}

export async function getLessonsInRange(user, from, to) {
  const parse = value => (typeof value === 'string' && Number.isFinite(Date.parse(value)) ? new Date(value) : null);
  const start = parse(from);
  const end = parse(to);
  if (!start || !end || end <= start) throw new ApiError(400, 'Select a valid calendar range.');
  if (end - start > CALENDAR_MAX_DAYS * 86400000) throw new ApiError(400, `Calendar range is limited to ${CALENDAR_MAX_DAYS} days.`);
  const lessons = await Lesson.find({ ...ownerFilter(user), startsAt: { $gte: start, $lt: end } })
    .populate('teacher student', 'name email avatarVersion').sort({ startsAt: 1 }).limit(500).lean();
  return lessons.map(lessonView);
}

export async function updateLessonStatus(teacher, lessonId, status) {
  requireObjectId(lessonId);
  if (!LESSON_STATUSES.includes(status) || status === 'scheduled') {
    throw new ApiError(400, 'Select completed or cancelled status.');
  }
  // Отметка урока и списание с абонемента сохраняются вместе или не сохраняются вовсе.
  const lesson = await mongoose.connection.transaction(async session => {
    const closed = await Lesson.findOneAndUpdate(
      { _id: lessonId, teacher: teacher.id, status: 'scheduled' },
      { $set: { status, completedAt: status === 'completed' ? new Date() : null } },
      { new: true, runValidators: true, session },
    );
    if (!closed) throw new ApiError(409, 'This lesson is unavailable or already closed.');
    if (status === 'completed') {
      closed.package = await consumeLesson(closed.teacher, closed.student, session);
      await closed.save({ session });
    }
    return closed;
  });
  publishWorkspaceUpdate([teacher.id, lesson.student.toString()]);
}

export async function linkStudent(teacher, email) {
  const student = await User.findOne({ email: requireEmail(email), role: 'student' });
  if (!student) throw new ApiError(404, 'No registered student with this email.');
  await StudentProfile.updateOne({ student: student._id }, { $addToSet: { teachers: teacher.id } }, { upsert: true });
  publishWorkspaceUpdate([teacher.id, student.id]);
  return person(student);
}

async function createNotification(homework, actor, type, session) {
  const recipient = type === 'submitted' ? homework.teacher : homework.student;
  const titles = { assigned: 'New homework', submitted: 'Homework submitted', reviewed: 'Homework reviewed' };
  const actions = { assigned: 'assigned', submitted: 'submitted an answer to', reviewed: 'reviewed' };
  await Notification.create([{
    recipient, homework: homework._id, type, title: titles[type],
    message: `${actor.name} ${actions[type]} "${homework.title}".`,
  }], { session });
}

export async function assignHomework(teacher, values, file) {
  const studentId = requireObjectId(values.studentId);
  const title = requireText(values.title, 'Title', 160);
  const instructions = requireText(values.instructions, 'Instructions', 10000);
  const workType = values.workType || 'homework';
  if (!HOMEWORK_TYPES.includes(workType)) throw new ApiError(400, 'Select a valid work type.');
  const resourceUrl = optionalHttpUrl(values.resourceUrl, 'Material link');
  const zoomUrl = optionalHttpUrl(values.zoomUrl, 'Zoom recording');
  let dueAt = null;
  if (values.dueAt != null && values.dueAt !== '') {
    if (typeof values.dueAt !== 'string' || !Number.isFinite(Date.parse(values.dueAt))) throw new ApiError(400, 'Invalid due date.');
    dueAt = new Date(values.dueAt);
  }
  const linked = await StudentProfile.exists({ student: studentId, teachers: teacher.id });
  if (!linked) throw new ApiError(403, 'Assign homework only to a student linked to your account.');
  // В базу попадают только безопасные метаданные; путь к файлу клиенту не раскрывается.
  const attachment = file ? {
    storageName: file.filename,
    originalName: file.originalname,
    mimeType: file.mimetype,
    size: file.size,
  } : undefined;
  const homework = await mongoose.connection.transaction(async session => {
    const [created] = await Homework.create([{
      teacher: teacher.id, student: studentId, workType, title, instructions, dueAt,
      resourceUrl, zoomUrl, attachment,
    }], { session });
    await createNotification(created, teacher, 'assigned', session);
    return created;
  });
  publishWorkspaceUpdate([teacher.id, studentId]);
  return homework.id;
}

export async function getHomeworkAttachment(user, homeworkId, attachmentId) {
  requireObjectId(homeworkId);
  requireObjectId(attachmentId);
  const homework = await Homework.findOne({ _id: homeworkId, ...ownerFilter(user) }).lean();
  const attachment = homework?.attachment;
  if (!attachment || attachment._id.toString() !== attachmentId) throw new ApiError(404, 'Attachment not found.');

  // Имя на диске создаёт сервер, поэтому итоговый путь не может выйти за пределы upload-папки.
  return {
    path: join(HOMEWORK_UPLOAD_DIR, attachment.storageName),
    name: attachment.originalName,
    mimeType: attachment.mimeType,
  };
}

export async function submitHomework(student, homeworkId, answer) {
  requireObjectId(homeworkId);
  const text = requireText(answer, 'Answer', 20000);
  const homework = await mongoose.connection.transaction(async session => {
    const updated = await Homework.findOneAndUpdate({ _id: homeworkId, student: student.id, status: 'assigned' }, {
      $set: { status: 'submitted', submission: { answer: text, submittedAt: new Date() } },
    }, { new: true, runValidators: true, session });
    if (!updated) throw new ApiError(409, 'This homework is unavailable or has already been submitted.');
    await createNotification(updated, student, 'submitted', session);
    return updated;
  });
  publishWorkspaceUpdate([student.id, homework.teacher.toString()]);
}

export async function reviewHomework(teacher, homeworkId, values) {
  requireObjectId(homeworkId);
  const feedback = requireText(values.feedback, 'Feedback', 10000);
  if (!HOMEWORK_GRADES.includes(values.grade)) throw new ApiError(400, 'Select a valid grade.');
  const homework = await mongoose.connection.transaction(async session => {
    const updated = await Homework.findOneAndUpdate({ _id: homeworkId, teacher: teacher.id, status: 'submitted' }, {
      $set: { status: 'reviewed', 'submission.feedback': feedback, 'submission.grade': values.grade, 'submission.reviewedAt': new Date() },
    }, { new: true, runValidators: true, session });
    if (!updated) throw new ApiError(409, 'This homework is unavailable or is not awaiting review.');
    await createNotification(updated, teacher, 'reviewed', session);
    return updated;
  });
  publishWorkspaceUpdate([teacher.id, homework.student.toString()]);
}

export async function readNotification(user, notificationId) {
  requireObjectId(notificationId);
  const result = await Notification.updateOne({ _id: notificationId, recipient: user.id }, { $set: { readAt: new Date() } });
  if (!result.matchedCount) throw new ApiError(404, 'Notification not found.');
  publishWorkspaceUpdate([user.id]);
}
