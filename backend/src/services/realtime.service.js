import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { authenticateToken } from '../middleware/auth.middleware.js';

let realtime;

export function attachRealtime(server) {
  realtime = new Server(server, { cors: { origin: env.clientOrigins } });
  realtime.use(async (socket, next) => {
    try {
      socket.data.user = await authenticateToken(socket.handshake.auth?.token);
      next();
    } catch {
      next(new Error('Authentication required.'));
    }
  });
  realtime.on('connection', (socket) => {
    socket.join(`user:${socket.data.user.id}`);
  });
  return realtime;
}

export function publishWorkspaceUpdate(userIds) {
  const rooms = [...new Set(userIds.map(id => `user:${id}`))];
  realtime?.to(rooms).emit('workspace:updated');
}
