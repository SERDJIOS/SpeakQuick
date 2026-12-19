import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Lesson } from '../models/Lesson.js';
import { LessonPackage, PACKAGE_CURRENCIES } from '../models/LessonPackage.js';
import { StudentProfile } from '../models/StudentProfile.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { requireObjectId, requireText } from '../utils/validation.js';
import { publishWorkspaceUpdate } from './realtime.service.js';
import { queueNotification } from './notification.service.js';

const objectId = value => new mongoose.Types.ObjectId(value);

export const packageView = item => ({
  id: item._id.toString(), lessonsTotal: item.lessonsTotal, lessonsUsed: item.lessonsUsed,
  price: item.price, currency: item.currency, status: item.status, paidAt: item.paidAt, finishedAt: item.finishedAt || null,
  note: item.note || null, createdAt: item.createdAt,
  source: item.source || 'teacher',
  course: item.course ? { language: item.course.language, level: item.course.level ?? null, track: item.course.track ?? null, format: item.course.format ?? null } : null,
});

// Списывает один урок со старейшего оплаченного абонемента, где ещё остались уроки.
export async function consumeLesson(teacherId, studentId, session) {
  const used = await LessonPackage.findOneAndUpdate(
    { teacher: teacherId, student: studentId, status: 'paid', deletedAt: null, $expr: { $lt: ['$lessonsUsed', '$lessonsTotal'] } },
    { $inc: { lessonsUsed: 1 } },
    { sort: { paidAt: 1, createdAt: 1 }, new: true, session },
  );
  return used?._id ?? null;
}

// Уроки, проведённые до оплаты, закрываются первым оплаченным абонементом, чтобы баланс сходился.
async function settleUnpaidLessons(lessonPackage, session) {
  const capacity = lessonPackage.lessonsTotal - lessonPackage.lessonsUsed;
  if (capacity <= 0) return;
  const unpaid = await Lesson.find(
    { teacher: lessonPackage.teacher, student: lessonPackage.student, status: 'completed', package: null },
    { _id: 1 },
    { sort: { startsAt: 1 }, limit: capacity, session },
  ).lean();
  if (!unpaid.length) return;
  await Lesson.updateMany({ _id: { $in: unpaid.map(item => item._id) } }, { $set: { package: lessonPackage._id } }, { session });
  await LessonPackage.updateOne({ _id: lessonPackage._id }, { $inc: { lessonsUsed: unpaid.length } }, { session });
}

function readPackageValues(values) {
  const lessonsTotal = Number(values.lessonsTotal);
  if (!Number.isInteger(lessonsTotal) || lessonsTotal < 1 || lessonsTotal > 200) {
    throw new ApiError(400, 'A package must contain between 1 and 200 lessons.');
  }
  let price = null;
  if (values.price != null && values.price !== '') {
    price = Number(values.price);
    if (!Number.isFinite(price) || price < 0 || price > 1000000) throw new ApiError(400, 'Enter a valid package price.');
    price = Math.round(price * 100) / 100;
  }
  const currency = values.currency || 'EUR';
  if (!PACKAGE_CURRENCIES.includes(currency)) throw new ApiError(400, 'Select a valid currency.');
  const note = values.note == null || values.note === '' ? null : requireText(values.note, 'Package note', 200);
  return { lessonsTotal, price, currency, note, paid: values.paid === true || values.paid === 'true' };
}

export async function createPackage(teacher, values) {
  const studentId = requireObjectId(values.studentId);
  const { paid, ...fields } = readPackageValues(values);
  const linked = await StudentProfile.exists({ student: studentId, teachers: teacher.id });
  if (!linked) throw new ApiError(403, 'Create packages only for a student linked to your account.');

  const created = await mongoose.connection.transaction(async session => {
    const [lessonPackage] = await LessonPackage.create([{
      ...fields, teacher: teacher.id, student: studentId,
      status: paid ? 'paid' : 'pending', paidAt: paid ? new Date() : null,
    }], { session });
    if (paid) await settleUnpaidLessons(lessonPackage, session);
    await queueNotification({
      recipient: studentId, type: 'package_added', refs: { lessonPackage: lessonPackage._id }, session,
      values: { teacher: teacher.name, paid, lessonCount: fields.lessonsTotal, amount: fields.price, currency: fields.currency },
    });
    return lessonPackage;
  });
  publishWorkspaceUpdate([teacher.id, studentId]);
  return created.id;
}

export async function findDefaultTeacher() {
  const teacher = env.defaultTeacherEmail
    ? await User.findOne({ email: env.defaultTeacherEmail, role: 'teacher' })
    : await User.findOne({ role: 'teacher' }).sort({ createdAt: 1 });
  if (!teacher) throw new ApiError(503, 'Package orders are temporarily unavailable. Please try again later.');
  return teacher;
}

export async function markPackagePaid(teacher, packageId) {
  requireObjectId(packageId);
  const lessonPackage = await mongoose.connection.transaction(async session => {
    const updated = await LessonPackage.findOneAndUpdate(
      { _id: packageId, teacher: teacher.id, status: 'pending', deletedAt: null },
      { $set: { status: 'paid', paidAt: new Date() } },
      { new: true, session },
    );
    if (!updated) throw new ApiError(409, 'This package is unavailable or already paid.');
    await settleUnpaidLessons(updated, session);
    await queueNotification({
      recipient: updated.student, type: 'payment_confirmed', refs: { lessonPackage: updated._id }, session,
      values: { lessonCount: updated.lessonsTotal, amount: updated.price, currency: updated.currency },
    });
    return updated;
  });
  publishWorkspaceUpdate([teacher.id, lessonPackage.student.toString()]);
}

// Учитель закрывает оплаченный абонемент целиком, когда уроки провели, но не отметили на сайте.
// Все оставшиеся уроки засчитываются проведёнными, остаток ученика уменьшается на столько же.
export async function finishPackage(teacher, packageId) {
  requireObjectId(packageId);
  const current = await LessonPackage.findOne(
    { _id: packageId, teacher: teacher.id, status: 'paid', deletedAt: null, $expr: { $lt: ['$lessonsUsed', '$lessonsTotal'] } },
  ).lean();
  if (!current) throw new ApiError(409, 'This package is unavailable, not paid yet or already finished.');
  // Условие на lessonsUsed защищает от одновременной отметки урока в календаре.
  const updated = await LessonPackage.findOneAndUpdate(
    { _id: current._id, lessonsUsed: current.lessonsUsed },
    { $set: { lessonsUsed: current.lessonsTotal, finishedAt: new Date() } },
    { new: true },
  );
  if (!updated) throw new ApiError(409, 'This package changed just now. Please try again.');
  publishWorkspaceUpdate([teacher.id, updated.student.toString()]);
}

// Учитель исправляет абонемент: число уроков, цену, валюту, заметку. Уроков не может стать меньше,
// чем уже проведено. Если в оплаченном абонементе стало больше уроков, ими закрываются уроки,
// проведённые без оплаты, а вручную закрытый абонемент снова открывается. Ученику уведомление не приходит.
export async function updatePackage(teacher, packageId, values) {
  requireObjectId(packageId);
  const { lessonsTotal, price, currency, note } = readPackageValues(values);
  const updated = await mongoose.connection.transaction(async session => {
    const current = await LessonPackage.findOne({ _id: packageId, teacher: teacher.id, deletedAt: null }, null, { session });
    if (!current) throw new ApiError(404, 'Package not found.');
    if (lessonsTotal < current.lessonsUsed) {
      throw new ApiError(409, `${current.lessonsUsed} lessons were already held from this package: it cannot have fewer.`);
    }
    const grows = lessonsTotal > current.lessonsTotal;
    current.set({ lessonsTotal, price, currency, note, ...(lessonsTotal > current.lessonsUsed ? { finishedAt: null } : {}) });
    await current.save({ session });
    if (grows && current.status === 'paid') await settleUnpaidLessons(current, session);
    return current;
  });
  publishWorkspaceUpdate([teacher.id, updated.student.toString()]);
}

// Учитель удаляет абонемент полностью — и новый, и уже использованный: он исчезает из истории и баланса
// у учителя и у ученика. Проведённые по нему уроки остаются в календаре и не становятся «неоплаченными».
export async function deletePackage(teacher, packageId) {
  requireObjectId(packageId);
  const lessonPackage = await LessonPackage.findOneAndUpdate(
    { _id: packageId, teacher: teacher.id, deletedAt: null },
    { $set: { deletedAt: new Date() } },
  );
  if (!lessonPackage) throw new ApiError(409, 'This package is unavailable or already deleted.');
  publishWorkspaceUpdate([teacher.id, lessonPackage.student.toString()]);
}

// Баланс считается по каждой паре учитель–ученик: учитель видит строку на ученика, ученик — на преподавателя.
export async function getBalances(user, teacherView, contacts) {
  const own = teacherView ? 'teacher' : 'student';
  const other = teacherView ? 'student' : 'teacher';
  const mine = objectId(user.id);
  const [packages, unpaid, scheduled] = await Promise.all([
    LessonPackage.find({ [own]: user.id, deletedAt: null }).sort({ createdAt: -1 }).lean(),
    Lesson.aggregate([
      { $match: { [own]: mine, status: 'completed', package: null } },
      { $group: { _id: `$${other}`, count: { $sum: 1 } } },
    ]),
    Lesson.aggregate([
      { $match: { [own]: mine, status: 'scheduled', startsAt: { $gte: new Date() } } },
      { $group: { _id: `$${other}`, count: { $sum: 1 } } },
    ]),
  ]);
  const countFor = (rows, id) => rows.find(row => row._id.toString() === id)?.count ?? 0;
  return contacts.map(contact => {
    const pair = packages.filter(item => item[other].toString() === contact.id);
    const paid = pair.filter(item => item.status === 'paid');
    return {
      counterpart: contact,
      remaining: paid.reduce((sum, item) => sum + item.lessonsTotal - item.lessonsUsed, 0),
      used: paid.reduce((sum, item) => sum + item.lessonsUsed, 0),
      awaitingPayment: pair.filter(item => item.status === 'pending').reduce((sum, item) => sum + item.lessonsTotal, 0),
      unpaidLessons: countFor(unpaid, contact.id),
      scheduled: countFor(scheduled, contact.id),
      packages: pair.map(packageView),
    };
  });
}
