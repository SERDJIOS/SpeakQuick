import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const authMiddleware = asyncHandler(async (req, _res, next) => {
  req.user = await authenticateToken(getTokenFromRequest(req));
  next();
});

export async function authenticateToken(token) {
  if (typeof token !== 'string' || !token) {
    throw new ApiError(401, 'Authentication required.');
  }

  let payload;

  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new ApiError(401, 'Invalid or expired token.');
  }

  if (typeof payload.sub !== 'string' || !/^[a-f\d]{24}$/i.test(payload.sub)) {
    throw new ApiError(401, 'Invalid or expired token.');
  }
  const user = await User.findById(payload.sub);

  if (!user) {
    throw new ApiError(401, 'User no longer exists.');
  }

  return user.toSafeJSON();
}

function getTokenFromRequest(req) {
  const authHeader = req.headers.authorization;

  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.slice(7);
  }

  return req.cookies?.accessToken || null;
}
