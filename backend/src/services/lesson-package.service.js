import mongoose from 'mongoose';
import { CATALOG_CURRENCY, findPlan } from '../config/course-catalog.js';
import { env } from '../config/env.js';
import { Lesson } from '../models/Lesson.js';
import { LessonPackage, PACKAGE_CURRENCIES } from '../models/LessonPackage.js';
import { StudentProfile } from '../models/StudentProfile.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { requireObjectId, requireText } from '../utils/validation.js';
import { publishWorkspaceUpdate } from './realtime.service.js';

const objectId = value => new mongoose.Types.ObjectId(value);

export const packageView = item => ({
  id: item._id.toString(), lessonsTotal: item.lessonsTotal, lessonsUsed: item.lessonsUsed,
  price: item.price, currency: item.currency, status: item.status, paidAt: item.paidAt,
  note: item.note || null, createdAt: item.createdAt,
  source: item.source || 'teacher', course: item.course ? { language: item.course.language, level: item.course.level } : null,
});

const MAX_OPEN_ORDERS = 3;

// Списывает один урок со старейшего оплаченного абонемента, где ещё остались уроки.
export async function consumeLesson(teacherId, studentId, session) {
  const used = await LessonPackage.findOneAndUpdate(
    { teacher: teacherId, student: studentId, status: 'paid', $expr: { $lt: ['$lessonsUsed', '$lessonsTotal'] } },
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

// Ученик оформляет заказ с главной: абонемент создаётся неоплаченным и сразу виден учителю.
export async function purchasePackage(student, values) {
  const plan = findPlan(values.language, values.level, Number(values.lessons));
  if (!plan) throw new ApiError(400, 'Select a course and a package from the list.');
  const openOrders = await LessonPackage.countDocuments({ student: student.id, source: 'purchase', status: 'pending' });
  if (openOrders >= MAX_OPEN_ORDERS) {
    throw new ApiError(409, 'You already have unpaid orders. Pay for them or contact your teacher before ordering more.');
  }
  const teacher = await findDefaultTeacher();
  const created = await mongoose.connection.transaction(async session => {
    // Покупка сама связывает ученика с учителем, поэтому заказ сразу появляется в обоих кабинетах.
    await StudentProfile.updateOne({ student: student.id }, { $addToSet: { teachers: teacher._id } }, { upsert: true, session });
    const [lessonPackage] = await LessonPackage.create([{
      teacher: teacher._id, student: student.id, lessonsTotal: plan.lessons, price: plan.price,
      currency: CATALOG_CURRENCY, source: 'purchase', course: { language: values.language, level: values.level },
    }], { session });
    return lessonPackage;
  });
  publishWorkspaceUpdate([teacher.id, student.id]);
  return created.id;
}

export async function markPackagePaid(teacher, packageId) {
  requireObjectId(packageId);
  const lessonPackage = await mongoose.connection.transaction(async session => {
    const updated = await LessonPackage.findOneAndUpdate(
      { _id: packageId, teacher: teacher.id, status: 'pending' },
      { $set: { status: 'paid', paidAt: new Date() } },
      { new: true, session },
    );
    if (!updated) throw new ApiError(409, 'This package is unavailable or already paid.');
    await settleUnpaidLessons(updated, session);
    return updated;
  });
  publishWorkspaceUpdate([teacher.id, lessonPackage.student.toString()]);
}

export async function deletePackage(teacher, packageId) {
  requireObjectId(packageId);
  // Абонемент, с которого уже списаны уроки, остаётся в истории, иначе баланс ученика потеряет основание.
  const lessonPackage = await LessonPackage.findOneAndDelete({ _id: packageId, teacher: teacher.id, lessonsUsed: 0 });
  if (!lessonPackage) throw new ApiError(409, 'This package is unavailable or lessons were already taken from it.');
  publishWorkspaceUpdate([teacher.id, lessonPackage.student.toString()]);
}

// Баланс считается по каждой паре учитель–ученик: учитель видит строку на ученика, ученик — на преподавателя.
export async function getBalances(user, teacherView, contacts) {
  const own = teacherView ? 'teacher' : 'student';
  const other = teacherView ? 'student' : 'teacher';
  const mine = objectId(user.id);
  const [packages, unpaid, scheduled] = await Promise.all([
    LessonPackage.find({ [own]: user.id }).sort({ createdAt: -1 }).lean(),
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
