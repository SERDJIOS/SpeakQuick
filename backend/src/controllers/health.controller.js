import { getDatabaseStatus } from '../config/database.js';

export function getHealth(_req, res) {
  res.json({
    status: 'ok',
    service: 'speakquick-api',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    database: getDatabaseStatus(),
  });
}
