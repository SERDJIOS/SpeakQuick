import mongoose from 'mongoose';
import { join } from 'node:path';
import { HOMEWORK_UPLOAD_DIR } from '../config/uploads.js';
import { Homework, HOMEWORK_TYPES } from '../models/Homework.js';
import { HOMEWORK_GRADES } from '../models/HomeworkSubmission.js';
import { Lesson, LESSON_STATUSES } from '../models/Lesson.js';
import { LessonPackage } from '../models/LessonPackage.js';
import { COURSE_LANGUAGES } from '../config/course-catalog.js';
import { Material } from '../models/Material.js';
import { ContactMessage } from '../models/ContactMessage.js';
import { Notification } from '../models/Notification.js';
import { StudentGroup } from '../models/StudentGroup.js';
import { nextStudentLevel, plannedLessons, STUDENT_LEVELS, studentLevel, StudentProfile } from '../models/StudentProfile.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { optionalHttpUrl, requireEmail, requireObjectId, requireText } from '../utils/validation.js';
import { consumeLesson, getBalances } from './lesson-package.service.js';
import { removeStoredFile } from './file-storage.service.js';
import { publishWorkspaceUpdate } from './realtime.service.js';
import { queueNotification } from './notification.service.js';

const isTeacher = user => ['teacher', 'admin'].includes(user.role);
const ownerFilter = user => ({ [isTeacher(user) ? 'teacher' : 'student']: user.id });
const person = user => user ? ({ id: user._id.toString(), name: user.name, email: user.email, avatarVersion: user.avatarVersion ?? null }) : null;
const attachmentView = file => file ? ({ id: file._id.toString(), name: file.originalName, mimeType: file.mimeType, size: file.size }) : null;
// Оба кабинета получают одинаковую запись занятия, меняется только отображаемый собеседник.
const lessonView = item => ({
  id: item._id.toString(), startsAt: item.startsAt, durationMinutes: item.durationMinutes,
  zoomUrl: item.zoomUrl || null, notes: item.notes || null, status: item.status,
  teacher: person(item.teacher), student: person(item.student),
  paidFromPackage: item.status === 'completed' ? Boolean(item.package) : null,
  noShow: item.status === 'completed' && Boolean(item.noShow),
});
// Урок, который уже идёт, остаётся в ленте до своего окончания.
const LONGEST_LESSON_MS = 240 * 60000;
const CALENDAR_MAX_DAYS = 62;

export async function initializeWorkspace() {
  // Transactions need collections and unique indexes before the first write.
  await Promise.all([Homework, Lesson, LessonPackage, Notification, StudentProfile, ContactMessage, StudentGroup, Material].map(async model => {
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
  const [homework, lessons, awaitingClose, notifications, unreadCount, profiles, groups, materials] = await Promise.all([
    Homework.find(ownerFilter(user)).populate('teacher student', 'name email avatarVersion').sort({ createdAt: -1 }).lean(),
    // Лента показывает только предстоящие и идущие уроки; вся история доступна в календаре.
    Lesson.find({ ...ownerFilter(user), status: 'scheduled', startsAt: { $gte: new Date(now.getTime() - LONGEST_LESSON_MS) } })
      .populate('teacher student', 'name email avatarVersion').sort({ startsAt: 1 }).limit(100).lean(),
    // Прошедший, но не отмеченный урок ещё не списан с абонемента — учителю нужно его закрыть.
    Lesson.countDocuments({
      ...ownerFilter(user), status: 'scheduled',
      $expr: { $lt: [{ $add: ['$startsAt', { $multiply: ['$durationMinutes', 60000] }] }, now] },
    }),
    // Тема уведомления (задание или материал) и участники нужны, чтобы показать текст на языке сайта.
    Notification.find({ recipient: user.id, dismissedAt: null }).sort({ createdAt: -1 }).limit(50)
      .populate({ path: 'homework', select: 'title teacher student', populate: { path: 'teacher student', select: 'name' } })
      .populate({ path: 'material', select: 'title teacher', populate: { path: 'teacher', select: 'name' } })
      .lean(),
    Notification.countDocuments({ recipient: user.id, readAt: null, dismissedAt: null }),
    StudentProfile.find(isTeacher(user) ? { teachers: user.id } : { student: user.id })
      .populate(isTeacher(user) ? 'student' : 'teachers', 'name email avatarVersion').lean(),
    isTeacher(user) ? StudentGroup.find({ teacher: user.id }).sort({ createdAt: 1 }).lean() : [],
    Material.find(ownerFilter(user)).populate('teacher student', 'name email avatarVersion').sort({ createdAt: -1 }).limit(200).lean(),
  ]);
  const contacts = (isTeacher(user) ? profiles.map(profile => profile.student) : profiles.flatMap(profile => profile.teachers))
    .filter(Boolean).map(person);
  const [balances, studentRequests] = await Promise.all([
    getBalances(user, isTeacher(user), contacts),
    isTeacher(user) ? findStudentRequests() : [],
  ]);
  // Путь ученика: уровень от учителя и пройденные уроки. Учитель видит путь каждого своего ученика.
  const ownProfiles = isTeacher(user) ? profiles.filter(profile => profile.student) : [profiles[0] || { student: user.id }];
  const levelPaths = await Promise.all(ownProfiles.map(async profile => {
    const studentId = (profile.student._id ?? profile.student).toString();
    return [studentId, await levelPath(profile, studentId)];
  }));
  return {
    homework: homework.map(item => ({
      id: item._id.toString(), title: item.title, instructions: item.instructions,
      workType: item.workType || 'homework', status: item.status, dueAt: item.dueAt, createdAt: item.createdAt,
      resourceUrl: item.resourceUrl || null, zoomUrl: item.zoomUrl || null,
      teacher: person(item.teacher), student: person(item.student),
      // Имя файла на диске клиенту не отдаётся: только то, что нужно показать и скачать.
      submission: item.submission ? {
        answer: item.submission.answer || '', submittedAt: item.submission.submittedAt,
        feedback: item.submission.feedback || null, grade: item.submission.grade || null,
        reviewedAt: item.submission.reviewedAt || null, attachment: attachmentView(item.submission.attachment),
      } : null,
      attachment: attachmentView(item.attachment),
    })),
    contacts,
    ...(isTeacher(user) ? { studentRequests, studentLevels: Object.fromEntries(levelPaths) } : { path: levelPaths[0][1] }),
    // Группы видит только их учитель; ученики, уже не связанные с учителем, из группы не показываются.
    groups: groups.map(group => ({
      id: group._id.toString(), name: group.name,
      students: group.students.map(String).filter(id => contacts.some(contact => contact.id === id)),
    })),
    // Материалы отдельно от домашних заданий: без срока, ответа и проверки.
    materials: materials.map(item => ({
      id: item._id.toString(), title: item.title, note: item.note || null, createdAt: item.createdAt,
      resourceUrl: item.resourceUrl || null, zoomUrl: item.zoomUrl || null, groupName: item.groupName || null,
      teacher: person(item.teacher), student: person(item.student),
      attachment: attachmentView(item.attachment),
    })),
    lessons: lessons
      .filter(item => item.startsAt.getTime() + item.durationMinutes * 60000 > now.getTime())
      .map(lessonView),
    balances,
    // Остаток — оплаченные, но ещё не проведённые уроки по всем абонементам.
    lessonsRemaining: balances.reduce((sum, balance) => sum + balance.remaining, 0),
    lessonsScheduled: balances.reduce((sum, balance) => sum + balance.scheduled, 0),
    lessonsAwaitingClose: awaitingClose,
    notifications: notifications.map(item => {
      const source = item.homework || item.material;
      // Кто совершил действие: ученик — для ответа на задание, преподаватель — для остального.
      const actor = item.type === 'submitted' ? item.homework?.student : source?.teacher;
      return {
        id: item._id.toString(), type: item.type,
        homeworkId: item.homework ? (item.homework._id ?? item.homework).toString() : null,
        materialId: item.material ? (item.material._id ?? item.material).toString() : null,
        subject: source?.title || null, actorName: actor?.name || null,
        // Адрес автора вопроса с сайта — чтобы ответить ему одной кнопкой.
        replyTo: item.type === 'contact_message' ? item.replyTo || null : null,
        title: item.title, message: item.message, readAt: item.readAt, createdAt: item.createdAt, emailStatus: item.emailStatus,
      };
    }),
    unreadCount,
  };
}

// Поля урока из формы: ученик, начало, длительность, ссылка Zoom, заметка.
function readLessonValues(values) {
  const studentId = requireObjectId(values.studentId);
  if (typeof values.startsAt !== 'string' || !Number.isFinite(Date.parse(values.startsAt))) {
    throw new ApiError(400, 'Select a valid lesson date and time.');
  }
  const startsAt = new Date(values.startsAt);
  const durationMinutes = Number(values.durationMinutes);
  if (!Number.isInteger(durationMinutes) || durationMinutes < 15 || durationMinutes > 240) {
    throw new ApiError(400, 'Lesson duration must be between 15 and 240 minutes.');
  }
  const zoomUrl = optionalHttpUrl(values.zoomUrl, 'Zoom link');
  const notes = values.notes == null || values.notes === '' ? null : requireText(values.notes, 'Lesson note', 2000);
  return { studentId, startsAt, durationMinutes, zoomUrl, notes };
}

async function requireLinkedStudent(teacher, studentId) {
  const linked = await StudentProfile.exists({ student: studentId, teachers: teacher.id });
  if (!linked) throw new ApiError(403, 'Schedule lessons only with a student linked to your account.');
}

// Проверяем пересечение для обоих участников, чтобы календарь не содержал двойных бронирований.
// exceptId — сам переносимый урок, он не мешает сам себе.
async function requireFreeTime(teacher, studentId, startsAt, durationMinutes, exceptId = null) {
  const endsAt = new Date(startsAt.getTime() + durationMinutes * 60000);
  const possibleConflicts = await Lesson.find({
    status: 'scheduled',
    startsAt: { $lt: endsAt },
    $or: [{ teacher: teacher.id }, { student: studentId }],
    ...(exceptId ? { _id: { $ne: exceptId } } : {}),
  }).lean();
  const conflict = possibleConflicts.some(item => (
    new Date(item.startsAt).getTime() + item.durationMinutes * 60000 > startsAt.getTime()
  ));
  if (conflict) throw new ApiError(409, 'This time overlaps another scheduled lesson.');
}

export async function createLesson(teacher, values) {
  const { studentId, startsAt, durationMinutes, zoomUrl, notes } = readLessonValues(values);
  if (startsAt <= new Date()) throw new ApiError(400, 'Lesson must start in the future.');
  await requireLinkedStudent(teacher, studentId);
  await requireFreeTime(teacher, studentId, startsAt, durationMinutes);

  // Урок и письмо ученику сохраняются вместе.
  const lesson = await mongoose.connection.transaction(async session => {
    const [created] = await Lesson.create([{ teacher: teacher.id, student: studentId, startsAt, durationMinutes, zoomUrl, notes }], { session });
    await queueNotification({
      recipient: studentId, type: 'lesson_scheduled', refs: { lesson: created._id }, session,
      values: { teacher: teacher.name, lessonAt: startsAt, minutes: durationMinutes, zoomUrl },
    });
    return created;
  });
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

// noShow — ученик не пришёл: урок закрывается как проведённый (списывается с абонемента), но помечен.
export async function updateLessonStatus(teacher, lessonId, status, noShow = false) {
  requireObjectId(lessonId);
  const missed = status === 'completed' && (noShow === true || noShow === 'true');
  if (!LESSON_STATUSES.includes(status) || status === 'scheduled') {
    throw new ApiError(400, 'Select completed or cancelled status.');
  }
  // Отметка урока и списание с абонемента сохраняются вместе или не сохраняются вовсе.
  const lesson = await mongoose.connection.transaction(async session => {
    const closed = await Lesson.findOneAndUpdate(
      { _id: lessonId, teacher: teacher.id, status: 'scheduled' },
      { $set: { status, completedAt: status === 'completed' ? new Date() : null, noShow: missed } },
      { new: true, runValidators: true, session },
    );
    if (!closed) throw new ApiError(409, 'This lesson is unavailable or already closed.');
    if (status === 'completed') {
      closed.package = await consumeLesson(closed.teacher, closed.student, session);
      await closed.save({ session });
    }
    await queueNotification({
      recipient: closed.student, type: missed ? 'lesson_missed' : status === 'completed' ? 'lesson_completed' : 'lesson_cancelled',
      refs: { lesson: closed._id }, values: { lessonAt: closed.startsAt }, session,
    });
    return closed;
  });
  publishWorkspaceUpdate([teacher.id, lesson.student.toString()]);
}

// Исправление ошибочной отметки: проведённый урок становится отменённым и возвращается на свой абонемент,
// отменённый — проведённым и списывается, как обычная отметка. Ученику письмо не отправляем, чтобы не путать.
export async function correctLessonStatus(teacher, lessonId, status) {
  requireObjectId(lessonId);
  const from = { cancelled: 'completed', completed: 'cancelled' }[status];
  if (!from) throw new ApiError(400, 'Select completed or cancelled status.');
  const lesson = await mongoose.connection.transaction(async session => {
    const current = await Lesson.findOne({ _id: lessonId, teacher: teacher.id, status: from }, null, { session });
    if (!current) throw new ApiError(409, 'This lesson is unavailable or its status has already changed.');
    if (status === 'cancelled') {
      if (current.package) {
        // Урок возвращается на абонемент; если абонемент закрывали вручную, он снова открыт.
        await LessonPackage.updateOne(
          { _id: current.package, deletedAt: null, lessonsUsed: { $gt: 0 } },
          { $inc: { lessonsUsed: -1 }, $set: { finishedAt: null } },
          { session },
        );
      }
      current.set({ status, completedAt: null, package: null, noShow: false });
    } else {
      current.set({ status, completedAt: new Date(), noShow: false, package: await consumeLesson(current.teacher, current.student, session) });
    }
    await current.save({ session });
    return current;
  });
  publishWorkspaceUpdate([teacher.id, lesson.student.toString()]);
}

// Проведённый урок: учитель отмечает, что ученик не пришёл, или снимает эту отметку. Баланс не меняется —
// урок в обоих случаях засчитан. Ученику письмо не отправляем, это исправление записи.
export async function setLessonNoShow(teacher, lessonId, noShow) {
  requireObjectId(lessonId);
  if (typeof noShow !== 'boolean') throw new ApiError(400, 'Say whether the student missed the lesson.');
  const lesson = await Lesson.findOneAndUpdate(
    { _id: lessonId, teacher: teacher.id, status: 'completed' },
    { $set: { noShow } },
    { new: true },
  );
  if (!lesson) throw new ApiError(409, 'Only a held lesson can be marked as missed.');
  publishWorkspaceUpdate([teacher.id, lesson.student.toString()]);
}

// Учитель меняет урок: время, длительность, Zoom, заметку, а у запланированного — и ученика.
// Запланированный урок нельзя перенести в прошлое или на занятое время; ученик получает уведомление
// «Урок перенесён» / «Урок изменён». Прошедший урок правится без уведомлений (исправление записи).
export async function updateLesson(teacher, lessonId, values) {
  requireObjectId(lessonId);
  const next = readLessonValues(values);
  const current = await Lesson.findOne({ _id: lessonId, teacher: teacher.id });
  if (!current) throw new ApiError(404, 'Lesson not found.');
  const previousStudent = current.student.toString();
  const studentChanged = next.studentId !== previousStudent;
  const moved = next.startsAt.getTime() !== current.startsAt.getTime();
  const scheduled = current.status === 'scheduled';
  if (scheduled) {
    if (moved && next.startsAt <= new Date()) throw new ApiError(400, 'Lesson must start in the future.');
    if (studentChanged) await requireLinkedStudent(teacher, next.studentId);
    await requireFreeTime(teacher, next.studentId, next.startsAt, next.durationMinutes, current._id);
  } else if (studentChanged) {
    throw new ApiError(409, 'Only a scheduled lesson can be moved to another student.');
  }
  const visibleChange = moved || studentChanged || next.durationMinutes !== current.durationMinutes || next.zoomUrl !== (current.zoomUrl || null);
  const previousStartsAt = current.startsAt;
  await mongoose.connection.transaction(async session => {
    current.set({ student: next.studentId, startsAt: next.startsAt, durationMinutes: next.durationMinutes, zoomUrl: next.zoomUrl, notes: next.notes });
    await current.save({ session });
    if (!scheduled || !visibleChange) return;
    if (studentChanged) {
      await queueNotification({ recipient: previousStudent, type: 'lesson_cancelled', refs: { lesson: current._id }, values: { lessonAt: previousStartsAt }, session });
      await queueNotification({
        recipient: next.studentId, type: 'lesson_scheduled', refs: { lesson: current._id }, session,
        values: { teacher: teacher.name, lessonAt: next.startsAt, minutes: next.durationMinutes, zoomUrl: next.zoomUrl },
      });
    } else {
      await queueNotification({
        recipient: next.studentId, type: 'lesson_updated', refs: { lesson: current._id }, session,
        values: { teacher: teacher.name, lessonAt: next.startsAt, minutes: next.durationMinutes, zoomUrl: next.zoomUrl, moved },
      });
    }
  });
  publishWorkspaceUpdate([teacher.id, previousStudent, next.studentId]);
}

// Урок, поставленный по ошибке, удаляется совсем: из календаря, ленты и истории, вместе с его уведомлениями.
// Проведённый урок сначала возвращается на свой абонемент. Ученику новое уведомление не приходит.
export async function deleteLesson(teacher, lessonId) {
  requireObjectId(lessonId);
  const removed = await mongoose.connection.transaction(async session => {
    const lesson = await Lesson.findOneAndDelete({ _id: lessonId, teacher: teacher.id }, { session });
    if (!lesson) throw new ApiError(404, 'Lesson not found.');
    if (lesson.status === 'completed' && lesson.package) {
      await LessonPackage.updateOne(
        { _id: lesson.package, deletedAt: null, lessonsUsed: { $gt: 0 } },
        { $inc: { lessonsUsed: -1 }, $set: { finishedAt: null } },
        { session },
      );
    }
    await Notification.deleteMany({ lesson: lesson._id }, { session });
    return lesson;
  });
  publishWorkspaceUpdate([teacher.id, removed.student.toString()]);
}

export async function linkStudent(teacher, email) {
  const student = await User.findOne({ email: requireEmail(email), role: 'student' });
  if (!student) throw new ApiError(404, 'No registered student with this email.');
  return linkStudentAccount(teacher, student);
}

// Заявки: ученики, которые зарегистрировались сами и ещё не привязаны ни к одному учителю.
// Учитель добавляет их одной кнопкой, без копирования email.
async function findStudentRequests() {
  const taken = await StudentProfile.find({ $or: [{ 'teachers.0': { $exists: true } }, { requestDeclinedAt: { $ne: null } }] }).select('student').lean();
  const students = await User.find({ role: 'student', _id: { $nin: taken.map(profile => profile.student) } })
    .select('name email avatarVersion createdAt').sort({ createdAt: -1 }).limit(50).lean();
  return students.map(student => ({ ...person(student), registeredAt: student.createdAt }));
}

async function requestedStudent(studentId) {
  requireObjectId(studentId);
  const student = await User.findOne({ _id: studentId, role: 'student' });
  if (!student) throw new ApiError(404, 'Student not found.');
  return student;
}

export async function acceptStudentRequest(teacher, studentId) {
  return linkStudentAccount(teacher, await requestedStudent(studentId));
}

export async function declineStudentRequest(teacher, studentId) {
  const student = await requestedStudent(studentId);
  await StudentProfile.updateOne({ student: student._id }, { $set: { requestDeclinedAt: new Date() } }, { upsert: true });
  publishWorkspaceUpdate([teacher.id]);
}

async function linkStudentAccount(teacher, student) {
  // Письмо только при первой привязке, повторное добавление ученика ничего не шлёт.
  const alreadyLinked = await StudentProfile.exists({ student: student._id, teachers: teacher.id });
  await StudentProfile.updateOne({ student: student._id }, { $addToSet: { teachers: teacher.id }, $set: { requestDeclinedAt: null } }, { upsert: true });
  if (!alreadyLinked) {
    await queueNotification({ recipient: student._id, type: 'student_linked', values: { teacher: teacher.name } });
  }
  publishWorkspaceUpdate([teacher.id, student.id]);
  return person(student);
}

async function createNotification(homework, actor, type, session) {
  // Ответ ученика уходит преподавателю, назначение и проверка — ученику.
  const recipient = type === 'submitted' ? homework.teacher : homework.student;
  await queueNotification({
    recipient, type, refs: { homework: homework._id }, session,
    values: { title: homework.title, classwork: homework.workType === 'classwork', ...(type === 'submitted' ? { student: actor.name } : { teacher: actor.name }) },
  });
}

// Учитель отправляет задание или материал одному ученику (studentId) или всей группе (groupId):
// каждый участник группы получает своё задание со своим ответом, проверкой и уведомлением.
export async function assignHomework(teacher, values, file) {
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
  const studentIds = await resolveRecipients(teacher, values);
  // В базу попадают только безопасные метаданные; путь к файлу клиенту не раскрывается.
  // Для группы один загруженный файл прикрепляется к заданию каждого участника.
  const attachment = file ? {
    storageName: file.filename,
    originalName: file.originalname,
    mimeType: file.mimetype,
    size: file.size,
  } : undefined;
  const created = await mongoose.connection.transaction(async session => {
    const items = [];
    for (const studentId of studentIds) {
      const [homework] = await Homework.create([{
        teacher: teacher.id, student: studentId, workType, title, instructions, dueAt,
        resourceUrl, zoomUrl, attachment,
      }], { session });
      await createNotification(homework, teacher, 'assigned', session);
      items.push(homework);
    }
    return items;
  });
  publishWorkspaceUpdate([teacher.id, ...studentIds]);
  return { id: created[0].id, count: created.length };
}

// Учитель исправляет отправленное задание: название, текст, срок, ссылки и файл (заменить или добавить).
// Ответ ученика и проверка не меняются. Ученик получает уведомление «Задание изменено»,
// пока работа не проверена; у проверенной правка идёт без уведомления.
export async function updateHomework(teacher, homeworkId, values, file) {
  requireObjectId(homeworkId);
  const title = requireText(values.title, 'Title', 160);
  const instructions = requireText(values.instructions, 'Instructions', 10000);
  const resourceUrl = optionalHttpUrl(values.resourceUrl, 'Material link');
  const zoomUrl = optionalHttpUrl(values.zoomUrl, 'Zoom recording');
  let dueAt = null;
  if (values.dueAt != null && values.dueAt !== '') {
    if (typeof values.dueAt !== 'string' || !Number.isFinite(Date.parse(values.dueAt))) throw new ApiError(400, 'Invalid due date.');
    dueAt = new Date(values.dueAt);
  }
  const homework = await Homework.findOne({ _id: homeworkId, teacher: teacher.id });
  if (!homework) throw new ApiError(404, 'Homework not found.');
  const oldFile = file ? homework.attachment?.storageName : null;
  await mongoose.connection.transaction(async session => {
    homework.set({ title, instructions, dueAt, resourceUrl, zoomUrl });
    if (file) homework.attachment = { storageName: file.filename, originalName: file.originalname, mimeType: file.mimetype, size: file.size };
    await homework.save({ session });
    if (homework.status !== 'reviewed') {
      // У задания одно уведомление «изменено»: при новой правке прежнее заменяется свежим.
      await Notification.deleteMany({ homework: homework._id, type: 'homework_updated' }, { session });
      await createNotification(homework, teacher, 'homework_updated', session);
    }
  });
  // Файл группы общий для всех копий: удаляем старый, только если на него больше никто не ссылается.
  if (oldFile && !(await Homework.exists({ 'attachment.storageName': oldFile })) && !(await Material.exists({ 'attachment.storageName': oldFile }))) {
    await removeStoredFile(oldFile);
  }
  publishWorkspaceUpdate([teacher.id, homework.student.toString()]);
}

export async function resolveRecipients(teacher, values, withGroup = false) {
  if (values.groupId) {
    const group = await StudentGroup.findOne({ _id: requireObjectId(values.groupId), teacher: teacher.id }).lean();
    if (!group) throw new ApiError(404, 'Group not found.');
    const linked = await StudentProfile.find({ student: { $in: group.students }, teachers: teacher.id }).select('student').lean();
    if (!linked.length) throw new ApiError(400, 'This group has no students yet.');
    const ids = linked.map(profile => profile.student.toString());
    return withGroup ? { ids, groupName: group.name } : ids;
  }
  const studentId = requireObjectId(values.studentId);
  const linked = await StudentProfile.exists({ student: studentId, teachers: teacher.id });
  if (!linked) throw new ApiError(403, 'Assign homework only to a student linked to your account.');
  return withGroup ? { ids: [studentId], groupName: null } : [studentId];
}

// Группы: название и ученики, связанные с этим учителем.
async function readGroup(teacher, values) {
  const name = requireText(values.name, 'Group name', 80);
  if (!Array.isArray(values.studentIds) || !values.studentIds.length) throw new ApiError(400, 'Select at least one student.');
  const studentIds = [...new Set(values.studentIds.map(requireObjectId))];
  const linked = await StudentProfile.countDocuments({ student: { $in: studentIds }, teachers: teacher.id });
  if (linked !== studentIds.length) throw new ApiError(403, 'Add only students linked to your account.');
  return { name, students: studentIds };
}

export async function createGroup(teacher, values) {
  const group = await StudentGroup.create({ teacher: teacher.id, ...(await readGroup(teacher, values)) });
  publishWorkspaceUpdate([teacher.id]);
  return group.id;
}

export async function updateGroup(teacher, groupId, values) {
  requireObjectId(groupId);
  const updated = await StudentGroup.findOneAndUpdate({ _id: groupId, teacher: teacher.id }, { $set: await readGroup(teacher, values) });
  if (!updated) throw new ApiError(404, 'Group not found.');
  publishWorkspaceUpdate([teacher.id]);
}

// Удаление группы не трогает задания, уже отправленные её участникам.
// Проведённые уроки ученика — как «Проведено» в абонементах: списанные с оплаченных абонементов (в том числе
// закрытые кнопкой «Завершить» без отметки в календаре) плюс проведённые уроки, ещё не покрытые оплатой.
async function heldLessons(studentId) {
  const [packages, unpaid] = await Promise.all([
    LessonPackage.find({ student: studentId, status: 'paid', deletedAt: null }, 'lessonsUsed').lean(),
    Lesson.countDocuments({ student: studentId, status: 'completed', package: null }),
  ]);
  return packages.reduce((sum, item) => sum + item.lessonsUsed, 0) + unpaid;
}

// Уроки текущего уровня: проведено сейчас минус проведено к переходу на этот уровень; до первого перехода — все.
async function levelPath(profile, studentId) {
  const lessonsDone = Math.max(0, await heldLessons(studentId) - (profile.levelBase || 0));
  // Курс (B1 = B1.1 + B1.2) — цель: уроки всего курса; часть (B1.2) — уроки этой части.
  const level = studentLevel(profile.level);
  return { level, nextLevel: nextStudentLevel(level), lessonsDone, lessonsPlanned: plannedLessons(level), language: await studentLanguage(profile, studentId) };
}

// Язык ученика: выбранный учителем, иначе — язык последнего курса, на который он записался.
async function studentLanguage(profile, studentId) {
  if (profile.language) return profile.language;
  const latest = await LessonPackage.findOne({ student: studentId, deletedAt: null, 'course.language': { $exists: true } }, 'course')
    .sort({ createdAt: -1 }).lean();
  return latest?.course?.language ?? null;
}

// Учитель ставит или поправляет уровень (счёт уроков не меняется) и язык ученика либо переводит ученика на следующий
// уровень (advance): тогда уроки нового уровня считаются с нуля.
export async function setStudentLevel(teacher, studentId, values = {}) {
  requireObjectId(studentId);
  const profile = await StudentProfile.findOne({ student: studentId, teachers: teacher.id });
  if (!profile) throw new ApiError(404, 'Student not found.');
  if (values.advance === true) {
    const next = nextStudentLevel(profile.level);
    if (!next) throw new ApiError(409, studentLevel(profile.level) ? 'This is the last level.' : 'Set the current level first.');
    profile.set({ level: next, levelBase: await heldLessons(studentId) });
  } else {
    if (!('level' in values) && !('language' in values)) throw new ApiError(400, 'Nothing to change.');
    if ('level' in values) {
      const level = values.level === '' || values.level == null ? null : values.level;
      if (level !== null && !STUDENT_LEVELS.includes(level)) throw new ApiError(400, 'Unknown level.');
      profile.set({ level });
      if (!level) profile.set({ levelBase: 0 });
    }
    if ('language' in values) {
      const language = values.language === '' || values.language == null ? null : values.language;
      if (language !== null && !COURSE_LANGUAGES.includes(language)) throw new ApiError(400, 'Unknown language.');
      profile.set({ language });
    }
  }
  await profile.save();
  publishWorkspaceUpdate([teacher.id, studentId]);
  return levelPath(profile, studentId);
}

// Учитель убирает ученика из своего списка и из своих групп. Аккаунт ученика, его задания,
// уроки и оплаты остаются: если добавить ученика снова, вся история вернётся.
export async function unlinkStudent(teacher, studentId) {
  requireObjectId(studentId);
  const result = await StudentProfile.updateOne({ student: studentId, teachers: teacher.id }, { $pull: { teachers: teacher.id } });
  if (!result.modifiedCount) throw new ApiError(404, 'Student not found.');
  await StudentGroup.updateMany({ teacher: teacher.id, students: studentId }, { $pull: { students: studentId } });
  // Убранный ученик не должен снова всплыть в заявках.
  await StudentProfile.updateOne({ student: studentId, teachers: { $size: 0 } }, { $set: { requestDeclinedAt: new Date() } });
  publishWorkspaceUpdate([teacher.id, studentId]);
}

export async function deleteGroup(teacher, groupId) {
  requireObjectId(groupId);
  const removed = await StudentGroup.findOneAndDelete({ _id: groupId, teacher: teacher.id });
  if (!removed) throw new ApiError(404, 'Group not found.');
  publishWorkspaceUpdate([teacher.id]);
}

export async function getHomeworkAttachment(user, homeworkId, attachmentId) {
  requireObjectId(homeworkId);
  requireObjectId(attachmentId);
  const homework = await Homework.findOne({ _id: homeworkId, ...ownerFilter(user) }).lean();
  // Файл задания от учителя или файл ответа от ученика: оба видят учитель и ученик этого задания.
  const attachment = [homework?.attachment, homework?.submission?.attachment]
    .find(item => item && item._id.toString() === attachmentId);
  if (!attachment) throw new ApiError(404, 'Attachment not found.');

  // Имя на диске создаёт сервер, поэтому итоговый путь не может выйти за пределы upload-папки.
  return {
    storageName: attachment.storageName,
    path: join(HOMEWORK_UPLOAD_DIR, attachment.storageName),
    name: attachment.originalName,
    mimeType: attachment.mimeType,
  };
}

export async function submitHomework(student, homeworkId, answer, file) {
  requireObjectId(homeworkId);
  // Достаточно текста или файла: ученик может прислать готовый документ без комментария.
  const text = typeof answer === 'string' ? answer.trim() : '';
  if (!text && !file) throw new ApiError(400, 'Write an answer or attach a file.');
  if (text.length > 20000) throw new ApiError(400, 'The answer must contain at most 20000 characters.');
  const attachment = file ? {
    storageName: file.filename, originalName: file.originalname, mimeType: file.mimetype, size: file.size,
  } : undefined;
  const homework = await mongoose.connection.transaction(async session => {
    const updated = await Homework.findOneAndUpdate({ _id: homeworkId, student: student.id, status: 'assigned' }, {
      $set: { status: 'submitted', submission: { answer: text, attachment, submittedAt: new Date() } },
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

export async function readAllNotifications(user) {
  await Notification.updateMany({ recipient: user.id, readAt: null, dismissedAt: null }, { $set: { readAt: new Date() } });
  publishWorkspaceUpdate([user.id]);
}

// Уведомление скрывается из кабинета, но остаётся в базе: письмо по нему не теряется.
export async function dismissNotification(user, notificationId) {
  requireObjectId(notificationId);
  const now = new Date();
  const result = await Notification.updateOne(
    { _id: notificationId, recipient: user.id, dismissedAt: null },
    [{ $set: { dismissedAt: now, readAt: { $ifNull: ['$readAt', now] } } }],
  );
  if (!result.matchedCount) throw new ApiError(404, 'Notification not found.');
  publishWorkspaceUpdate([user.id]);
}

export async function dismissAllNotifications(user) {
  const now = new Date();
  await Notification.updateMany(
    { recipient: user.id, dismissedAt: null },
    [{ $set: { dismissedAt: now, readAt: { $ifNull: ['$readAt', now] } } }],
  );
  publishWorkspaceUpdate([user.id]);
}

export async function readNotification(user, notificationId) {
  requireObjectId(notificationId);
  const result = await Notification.updateOne({ _id: notificationId, recipient: user.id }, { $set: { readAt: new Date() } });
  if (!result.matchedCount) throw new ApiError(404, 'Notification not found.');
  publishWorkspaceUpdate([user.id]);
}
