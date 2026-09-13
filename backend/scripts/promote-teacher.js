import { parseArgs } from 'node:util';
import { connectDatabase, disconnectDatabase, isDatabaseConnected } from '../src/config/database.js';
import { requireEmail } from '../src/utils/validation.js';

try {
  const { values } = parseArgs({ options: { email: { type: 'string' } } });
  const email = requireEmail(values.email);
  await connectDatabase();
  if (!isDatabaseConnected()) throw new Error('Database is not connected.');
  const { User } = await import('../src/models/User.js');
  const user = await User.findOne({ email });
  if (!user) throw new Error('Register this account first, then run the command again.');
  if (user.role !== 'admin') { user.role = 'teacher'; await user.save(); }
  console.log(`Teacher workspace enabled for ${user.email}.`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await disconnectDatabase();
}
