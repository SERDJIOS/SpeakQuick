import { isDatabaseConnected } from '../config/database.js';
import { ApiError } from '../utils/ApiError.js';

export function requireDatabase(_req, _res, next) {
  if (!isDatabaseConnected()) {
    next(new ApiError(503, 'Database is not connected. Check MongoDB Atlas Network Access or MONGODB_URI.'));
    return;
  }

  next();
}
