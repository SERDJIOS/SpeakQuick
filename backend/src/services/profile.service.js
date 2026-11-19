import { NOTIFICATION_LOCALES, isValidTimeZone } from './notification-texts.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { requireObjectId, requireText } from '../utils/validation.js';
import { publishWorkspaceUpdate } from './realtime.service.js';
import { StudentProfile } from '../models/StudentProfile.js';

export const AVATAR_MAX_BYTES = 400 * 1024;
// Тип определяем по первым байтам файла, а не по заявленному клиентом mime.
const SIGNATURES = [
  { mimeType: 'image/jpeg', test: bytes => bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF },
  { mimeType: 'image/png', test: bytes => bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])) },
  { mimeType: 'image/webp', test: bytes => bytes.subarray(0, 4).toString('latin1') === 'RIFF' && bytes.subarray(8, 12).toString('latin1') === 'WEBP' },
];

function decodeImage(value) {
  const match = typeof value === 'string' && /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(value);
  if (!match) throw new ApiError(400, 'Upload a JPEG, PNG or WebP image.');
  const bytes = Buffer.from(match[1], 'base64');
  if (!bytes.length || bytes.length > AVATAR_MAX_BYTES) throw new ApiError(413, 'The photo is too large.');
  const kind = SIGNATURES.find(signature => signature.test(bytes));
  if (!kind) throw new ApiError(400, 'Upload a JPEG, PNG or WebP image.');
  return { data: bytes, mimeType: kind.mimeType };
}

// Собеседники видят новое имя и фото сразу, без перезагрузки кабинета.
async function notifyContacts(user) {
  const profiles = user.role === 'student'
    ? await StudentProfile.find({ student: user._id }).select('teachers').lean()
    : await StudentProfile.find({ teachers: user._id }).select('student').lean();
  const ids = profiles.flatMap(profile => profile.teachers || [profile.student]).filter(Boolean).map(String);
  publishWorkspaceUpdate([user._id.toString(), ...ids]);
}

export async function updateProfile(userId, values) {
  const user = await User.findById(userId);
  if (!user) throw new ApiError(404, 'User not found.');
  const nameChanged = values.name !== undefined && values.name !== user.name;
  if (values.name !== undefined) {
    const name = requireText(values.name, 'Name', 80);
    if (name.length < 2) throw new ApiError(400, 'Name must contain at least 2 characters.');
    user.name = name;
  }
  // Сайт сам сообщает язык и часовой пояс — по ним составляются письма.
  if (values.locale !== undefined) {
    if (!NOTIFICATION_LOCALES.includes(values.locale)) throw new ApiError(400, 'Select a supported language.');
    user.locale = values.locale;
  }
  if (values.timeZone !== undefined) {
    if (!isValidTimeZone(values.timeZone)) throw new ApiError(400, 'Select a valid time zone.');
    user.timeZone = values.timeZone;
  }
  await user.save();
  if (nameChanged) await notifyContacts(user);
  return user.toSafeJSON();
}

export async function setAvatar(userId, image) {
  const avatar = decodeImage(image);
  const user = await User.findByIdAndUpdate(userId, { $set: { avatar, avatarVersion: Date.now() } }, { new: true });
  if (!user) throw new ApiError(404, 'User not found.');
  await notifyContacts(user);
  return user.toSafeJSON();
}

export async function removeAvatar(userId) {
  const user = await User.findByIdAndUpdate(userId, { $unset: { avatar: 1 }, $set: { avatarVersion: null } }, { new: true });
  if (!user) throw new ApiError(404, 'User not found.');
  await notifyContacts(user);
  return user.toSafeJSON();
}

export async function getAvatar(userId) {
  requireObjectId(userId);
  const user = await User.findById(userId).select('+avatar.data +avatar.mimeType avatarVersion').lean();
  if (!user?.avatar?.data) throw new ApiError(404, 'Photo not found.');
  return { data: Buffer.from(user.avatar.data.buffer ?? user.avatar.data), mimeType: user.avatar.mimeType, version: user.avatarVersion };
}
