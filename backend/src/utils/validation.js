import mongoose from 'mongoose';
import { ApiError } from './ApiError.js';

export function requireText(value, label, maximum) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maximum) {
    throw new ApiError(400, `${label} is required and must contain at most ${maximum} characters.`);
  }
  return value.trim();
}

export function requireObjectId(value) {
  if (typeof value !== 'string' || !mongoose.isObjectIdOrHexString(value)) {
    throw new ApiError(400, 'Invalid identifier.');
  }
  return value;
}

export function requireEmail(value) {
  const email = requireText(value, 'Email', 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError(400, 'Enter a valid email address.');
  return email;
}

// Необязательные ссылки принимают только безопасные веб-протоколы и нормализуются перед сохранением.
export function optionalHttpUrl(value, label) {
  if (value == null || value === '') return null;
  if (typeof value !== 'string' || value.length > 2048) throw new ApiError(400, `${label} is invalid.`);

  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Unsupported protocol');
    return url.toString();
  } catch {
    throw new ApiError(400, `${label} must be a valid http or https URL.`);
  }
}
