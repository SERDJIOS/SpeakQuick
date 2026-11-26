import { app } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { isDatabaseConnected } from './config/database.js';
import { initializeWorkspace } from './services/workspace.service.js';
import { attachRealtime } from './services/realtime.service.js';
import { startNotificationWorker } from './services/notification-worker.service.js';

let server;
let realtime;
let stopNotifications;

async function startServer() {
  await connectDatabase();
  if (isDatabaseConnected()) await initializeWorkspace();

  server = app.listen(env.port, () => {
    console.log('');
    console.log('SpeakQuick backend is ready');
    console.log(`API:      http://localhost:${env.port}`);
    console.log(`Health:   http://localhost:${env.port}/api/health`);
    console.log(`Frontend: ${env.clientUrl}`);
    console.log('');
  });
  // Большие видео и архивы на обычном соединении грузятся дольше стандартных 5 минут Node.
  server.requestTimeout = 2 * 60 * 60 * 1000;
  realtime = attachRealtime(server);
  if (env.emailWorker) stopNotifications = startNotificationWorker();
  else console.log('Email queue: off on this machine (only the live server sends notification emails).');
}

async function shutdown(signal) {
  console.log(`${signal} received. Closing SpeakQuick API...`);
  await stopNotifications?.();
  realtime?.disconnectSockets(true);

  if (server) {
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    return;
  }

  await disconnectDatabase();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection:', reason);
  shutdown('unhandledRejection');
});

startServer().catch((error) => {
  console.error('Failed to start SpeakQuick API:', error);
  process.exit(1);
});
