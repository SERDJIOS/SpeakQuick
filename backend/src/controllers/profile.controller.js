import * as profile from '../services/profile.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const updateProfile = asyncHandler(async (req, res) => {
  res.json({ user: await profile.updateProfile(req.user.id, { name: req.body?.name, locale: req.body?.locale, timeZone: req.body?.timeZone }) });
});

export const setAvatar = asyncHandler(async (req, res) => {
  res.json({ user: await profile.setAvatar(req.user.id, req.body?.image) });
});

export const removeAvatar = asyncHandler(async (req, res) => {
  res.json({ user: await profile.removeAvatar(req.user.id) });
});

// Фото открывается обычным <img> с другого домена, поэтому отдаётся без токена и с долгим кэшем:
// ссылка меняется вместе с версией фото.
export const getAvatar = asyncHandler(async (req, res) => {
  const avatar = await profile.getAvatar(req.params.id);
  res.set({
    'Content-Type': avatar.mimeType,
    'Cache-Control': 'public, max-age=31536000, immutable',
    'Cross-Origin-Resource-Policy': 'cross-origin',
  });
  res.send(avatar.data);
});
