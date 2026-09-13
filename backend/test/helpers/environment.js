import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

export async function createTestEnvironment({ clientUrl = 'http://localhost:5173' } = {}) {
  const replica = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  try {
    Object.assign(process.env, {
      NODE_ENV: 'test', MONGODB_URI: replica.getUri('speakquick_test'),
      JWT_SECRET: 'speakquick-isolated-test-signing-key', RATE_LIMIT_MAX: '10000',
      CLIENT_URL: clientUrl, SMTP_USER: 'test@example.test', SMTP_PASS: 'not-a-real-password',
    });
    const { app } = await import('../../src/app.js');
    const { attachRealtime } = await import('../../src/services/realtime.service.js');
    const { initializeWorkspace } = await import('../../src/services/workspace.service.js');
    const { User } = await import('../../src/models/User.js');
    const { signAccessToken } = await import('../../src/services/auth.service.js');
    await mongoose.connect(process.env.MONGODB_URI);
    await initializeWorkspace();
    const password = 'SpeakQuick-test-123!';
    const passwordHash = await bcrypt.hash(password, 4);
    const users = {};
    for (const [key, role] of [['teacher', 'teacher'], ['student', 'student'], ['otherTeacher', 'teacher'], ['otherStudent', 'student']]) {
      const user = await User.create({ name: key, email: `${key.toLowerCase()}@example.test`, role, passwordHash });
      users[key] = { id: user.id, name: user.name, email: user.email, role, password, token: signAccessToken(user) };
    }
    const server = app.listen(0, '127.0.0.1');
    const realtime = attachRealtime(server);
    await new Promise(resolve => server.once('listening', resolve));
    return {
      app, server, users, url: `http://127.0.0.1:${server.address().port}`,
      close: async () => {
        await new Promise(resolve => realtime.close(resolve));
        await mongoose.disconnect();
        await replica.stop();
      },
    };
  } catch (error) {
    await mongoose.disconnect();
    await replica.stop();
    throw error;
  }
}
