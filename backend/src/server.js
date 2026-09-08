import { app } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';

let server;

async function startServer() {
  await connectDatabase();

  server = app.listen(env.port, () => {
    console.log('');
    console.log('SpeakQuick backend is ready');
    console.log(`API:      http://localhost:${env.port}`);
    console.log(`Health:   http://localhost:${env.port}/api/health`);
    console.log(`Frontend: ${env.clientUrl}`);
    console.log('');
  });
}

async function shutdown(signal) {
  console.log(`${signal} received. Closing SpeakQuick API...`);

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
