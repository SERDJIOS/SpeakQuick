import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { User, USER_ROLES } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { findDefaultTeacher } from './lesson-package.service.js';
import { queueNotification } from './notification.service.js';
import { NOTIFICATION_LOCALES } from './notification-texts.js';
import { publishWorkspaceUpdate } from './realtime.service.js';
import { createTrial, readTrialRequest } from './trial.service.js';
import { createCourseEnrollment, readCourseRequest } from './course-enrollment.service.js';

const SALT_ROUNDS = 12;
const RESET_TOKEN_TTL_MS = 1000 * 60 * 30;

export function signAccessToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
    },
    env.jwtSecret,
    {
      expiresIn: '7d',
    }
  );
}

export async function registerStudent({ name, email, password, trial = false, language, locale, course }) {
  const normalizedEmail = normalizeEmail(email);
  const existingUser = await User.findOne({ email: normalizedEmail }).lean();

  if (existingUser) {
    throw new ApiError(409, 'A user with this email already exists.');
  }

  // Запись на пробный урок или на курс проверяется до создания аккаунта.
  const trialRequest = trial ? readTrialRequest({ language, locale }) : null;
  const courseRequest = !trial && course && typeof course === 'object' ? readCourseRequest({ ...course, locale }) : null;
  const booking = Boolean(trialRequest || courseRequest);
  // Без записи на урок преподаватель всё равно узнаёт о новом ученике; если преподавателя нет — регистрация не ломается.
  const teacher = booking ? await findDefaultTeacher() : await findDefaultTeacher().catch(() => null);
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const fields = {
    name: name.trim(), email: normalizedEmail, passwordHash, role: USER_ROLES.STUDENT,
    ...(NOTIFICATION_LOCALES.includes(locale) ? { locale } : {}),
  };

  // Аккаунт, запись и уведомления (они же письма) создаются одной транзакцией.
  const user = teacher
    ? await mongoose.connection.transaction(async session => {
      const [created] = await User.create([fields], { session });
      if (trialRequest) await createTrial(created, teacher, trialRequest, session);
      else if (courseRequest) await createCourseEnrollment(created, teacher, courseRequest, session);
      else await queueNotification({ recipient: teacher._id, type: 'student_registered', values: { student: created.name, email: created.email }, session });
      return created;
    })
    : await User.create(fields);
  if (teacher) publishWorkspaceUpdate([teacher.id, user.id]);

  return {
    user: user.toSafeJSON(),
    token: signAccessToken(user),
  };
}

export async function loginUser({ email, password }) {
  const user = await User.findOne({ email: normalizeEmail(email) }).select('+passwordHash');

  if (!user) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);

  if (!passwordMatches) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  user.lastLoginAt = new Date();
  await user.save();

  return {
    user: user.toSafeJSON(),
    token: signAccessToken(user),
  };
}

export async function getCurrentUser(userId) {
  const user = await User.findById(userId);

  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  return user.toSafeJSON();
}

export async function createPasswordResetToken(email) {
  const user = await User.findOne({ email: normalizeEmail(email) });

  if (!user) {
    return null;
  }

  const token = crypto.randomBytes(32).toString('hex');
  user.resetPasswordTokenHash = hashToken(token);
  user.resetPasswordExpiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
  await user.save();

  return {
    email: user.email,
    token,
    resetUrl: `${env.clientUrl}/reset-password/${token}`,
  };
}

export async function resetPassword({ token, password }) {
  const user = await User.findOne({
    resetPasswordTokenHash: hashToken(token),
    resetPasswordExpiresAt: { $gt: new Date() },
  }).select('+resetPasswordTokenHash +resetPasswordExpiresAt +passwordHash');

  if (!user) {
    throw new ApiError(400, 'Reset token is invalid or expired.');
  }

  user.passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  user.resetPasswordTokenHash = undefined;
  user.resetPasswordExpiresAt = undefined;
  await user.save();

  return user.toSafeJSON();
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function normalizeEmail(email) {
  return email.trim().toLowerCase();
}
