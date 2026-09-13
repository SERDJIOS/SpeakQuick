import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { unlink } from 'node:fs/promises';
import { join } from 'node:path';
import request from 'supertest';
import { io } from 'socket.io-client';
import { once } from 'node:events';
import { createTestEnvironment } from './helpers/environment.js';

let environment;
let api;
let users;
let homeworkId;
let Notification;
let Homework;
let deliverPendingNotifications;
let buildHomeworkEmail;
let homeworkUploadDir;
let attachmentStorageName;
const sockets = [];
const auth = user => ({ Authorization: `Bearer ${user.token}` });

before(async () => {
  environment = await createTestEnvironment();
  api = request(environment.server);
  users = environment.users;
  ({ Notification } = await import('../src/models/Notification.js'));
  ({ Homework } = await import('../src/models/Homework.js'));
  ({ deliverPendingNotifications } = await import('../src/services/notification-worker.service.js'));
  ({ buildHomeworkEmail } = await import('../src/services/homework-email.service.js'));
  ({ HOMEWORK_UPLOAD_DIR: homeworkUploadDir } = await import('../src/config/uploads.js'));
});
after(async () => {
  sockets.forEach(socket => socket.disconnect());
  // Тестовый upload удаляется после сценария и не загрязняет локальную папку материалов.
  if (attachmentStorageName) await unlink(join(homeworkUploadDir, attachmentStorageName)).catch(() => {});
  await environment?.close();
});

test('authentication and role checks protect workspace operations', async () => {
  await api.get('/api/workspace').expect(401);
  await api.post('/api/workspace/students').set(auth(users.student)).send({ email: users.otherStudent.email }).expect(403);
  await api.post('/api/workspace/homework').set(auth(users.student)).send({}).expect(403);
  const registered = await api.post('/api/auth/register').send({ name: 'Another student', email: 'new@example.test', password: 'New-password-123!', role: 'teacher' }).expect(201);
  assert.equal(registered.body.user.role, 'student');
  const login = await api.post('/api/auth/login').send({ email: users.teacher.email, password: users.teacher.password }).expect(200);
  assert.equal(login.body.user.role, 'teacher');
  assert.equal(login.headers['cache-control'], 'no-store');
});

test('password reset changes the password and consumes the reset token', async () => {
  const { createPasswordResetToken } = await import('../src/services/auth.service.js');
  const { token } = await createPasswordResetToken(users.otherStudent.email);
  const password = 'Changed-password-123!';
  await api.post(`/api/auth/reset-password/${token}`).send({ password }).expect(200);
  await api.post('/api/auth/login').send({ email: users.otherStudent.email, password: users.otherStudent.password }).expect(401);
  const login = await api.post('/api/auth/login').send({ email: users.otherStudent.email, password }).expect(200);
  assert.equal(login.body.user.id, users.otherStudent.id);
  await api.post(`/api/auth/reset-password/${token}`).send({ password: 'Another-password-123!' }).expect(400);
});

test('students must be linked before assignment; invalid input is rejected', async () => {
  const values = { studentId: users.student.id, title: 'Writing practice', instructions: 'Write two sentences.' };
  await api.post('/api/workspace/homework').set(auth(users.teacher)).send(values).expect(403);
  await api.post('/api/workspace/students').set(auth(users.teacher)).send({ email: users.student.email }).expect(201);
  await api.post('/api/workspace/students').set(auth(users.teacher)).send({ email: users.student.email }).expect(201);
  const workspace = await api.get('/api/workspace').set(auth(users.teacher)).expect(200);
  assert.equal(workspace.body.contacts.length, 1);
  await api.post('/api/workspace/homework').set(auth(users.teacher)).send({ ...values, title: ' ' }).expect(400);
  await api.post('/api/workspace/homework').set(auth(users.teacher)).send({ ...values, studentId: {} }).expect(400);
  await api.post('/api/workspace/homework').set(auth(users.teacher)).send({ ...values, dueAt: 'invalid' }).expect(400);
});

test('one scheduled lesson is shared by teacher and student without time conflicts', async () => {
  const startsAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const lesson = {
    studentId: users.student.id,
    startsAt,
    durationMinutes: 60,
    zoomUrl: 'https://zoom.us/j/123456789',
    notes: 'Conversation practice',
  };

  // Только связанный учитель планирует занятие, но результат видят оба участника.
  await api.post('/api/workspace/lessons').set(auth(users.student)).send(lesson).expect(403);
  const created = await api.post('/api/workspace/lessons').set(auth(users.teacher)).send(lesson).expect(201);
  assert.ok(created.body.id);
  await api.post('/api/workspace/lessons').set(auth(users.teacher)).send(lesson).expect(409);

  const teacherWorkspace = await api.get('/api/workspace').set(auth(users.teacher)).expect(200);
  const studentWorkspace = await api.get('/api/workspace').set(auth(users.student)).expect(200);
  const unrelatedWorkspace = await api.get('/api/workspace').set(auth(users.otherStudent)).expect(200);
  assert.equal(teacherWorkspace.body.lessonsRemaining, 1);
  assert.equal(studentWorkspace.body.lessonsRemaining, 1);
  assert.equal(studentWorkspace.body.lessons[0].teacher.id, users.teacher.id);
  assert.equal(teacherWorkspace.body.lessons[0].student.id, users.student.id);
  assert.equal(unrelatedWorkspace.body.lessons.length, 0);

  await api.patch(`/api/workspace/lessons/${created.body.id}/status`).set(auth(users.student)).send({ status: 'completed' }).expect(403);
  await api.patch(`/api/workspace/lessons/${created.body.id}/status`).set(auth(users.otherTeacher)).send({ status: 'completed' }).expect(409);
  await api.patch(`/api/workspace/lessons/${created.body.id}/status`).set(auth(users.teacher)).send({ status: 'completed' }).expect(204);
  const completed = await api.get('/api/workspace').set(auth(users.student)).expect(200);
  assert.equal(completed.body.lessonsRemaining, 0);
  assert.equal(completed.body.lessons[0].status, 'completed');
});

test('assignment and notification are committed together, with private live updates', async () => {
  const connect = async user => {
    const socket = io(environment.url, { auth: { token: user.token }, transports: ['websocket'], forceNew: true });
    sockets.push(socket);
    await once(socket, 'connect');
    return socket;
  };
  const teacherSocket = await connect(users.teacher);
  const studentSocket = await connect(users.student);
  const unrelatedSocket = await connect(users.otherStudent);
  let unrelatedUpdates = 0;
  unrelatedSocket.on('workspace:updated', () => unrelatedUpdates++);
  const teacherUpdated = once(teacherSocket, 'workspace:updated');
  const studentUpdated = once(studentSocket, 'workspace:updated');
  const result = await api.post('/api/workspace/homework').set(auth(users.teacher)).send({ studentId: users.student.id, title: 'Writing <practice>', instructions: 'Write two sentences.' }).expect(201);
  homeworkId = result.body.id;
  await Promise.all([teacherUpdated, studentUpdated]);
  assert.equal(unrelatedUpdates, 0);
  const own = await api.get('/api/workspace').set(auth(users.student)).expect(200);
  assert.equal(own.body.homework[0].id, homeworkId);
  assert.equal(own.body.notifications.length, 1);
  assert.equal(own.body.unreadCount, 1);
  for (const user of [users.otherStudent, users.otherTeacher]) {
    const unrelated = await api.get('/api/workspace').set(auth(user)).expect(200);
    assert.equal(unrelated.body.homework.length, 0);
    assert.equal(unrelated.body.notifications.length, 0);
  }
});

test('assignment rolls back when its notification cannot be saved', async () => {
  const original = Notification.create;
  Notification.create = async () => { throw new Error('Simulated notification storage failure'); };
  try {
    await api.post('/api/workspace/homework').set(auth(users.teacher)).send({ studentId: users.student.id, title: 'Rollback check', instructions: 'Should not be saved.' }).expect(500);
    assert.equal(await Homework.countDocuments({ title: 'Rollback check' }), 0);
  } finally { Notification.create = original; }
});

test('only the assigned student can submit, and repeated submission is rejected', async () => {
  const path = `/api/workspace/homework/${homeworkId}/submit`;
  await api.post(path).set(auth(users.otherStudent)).send({ answer: 'Wrong account' }).expect(409);
  await api.post(path).set(auth(users.teacher)).send({ answer: 'Wrong role' }).expect(403);
  await api.post(path).set(auth(users.student)).send({ answer: ' ' }).expect(400);
  const responses = await Promise.all([1, 2].map(() => api.post(path).set(auth(users.student)).send({ answer: 'I enjoy learning English. I practise every day.' })));
  assert.deepEqual(responses.map(response => response.status).sort(), [204, 409]);
  assert.equal(await Notification.countDocuments({ homework: homeworkId, type: 'submitted' }), 1);
  const teacher = await api.get('/api/workspace').set(auth(users.teacher)).expect(200);
  assert.match(teacher.body.homework[0].submission.answer, /learning English/);
  assert.equal(teacher.body.homework[0].status, 'submitted');
});

test('only the owner teacher can review; feedback and notifications reach the student', async () => {
  const path = `/api/workspace/homework/${homeworkId}/review`;
  const feedback = { feedback: 'Well done. Keep practising.', grade: 'excellent' };
  await api.post(path).set(auth(users.otherTeacher)).send(feedback).expect(409);
  await api.post(path).set(auth(users.student)).send(feedback).expect(403);
  await api.post(path).set(auth(users.teacher)).send({ ...feedback, grade: 'invalid' }).expect(400);
  await api.post(path).set(auth(users.teacher)).send(feedback).expect(204);
  await api.post(path).set(auth(users.teacher)).send(feedback).expect(409);
  const student = await api.get('/api/workspace').set(auth(users.student)).expect(200);
  assert.equal(student.body.homework[0].status, 'reviewed');
  assert.equal(student.body.homework[0].submission.grade, 'excellent');
  assert.equal(student.body.notifications.length, 2);
  const notification = student.body.notifications[0];
  await api.patch(`/api/workspace/notifications/${notification.id}/read`).set(auth(users.otherStudent)).expect(404);
  await api.patch(`/api/workspace/notifications/${notification.id}/read`).set(auth(users.student)).expect(204);
  const read = await api.get('/api/workspace').set(auth(users.student)).expect(200);
  assert.equal(read.body.unreadCount, 1);
});

test('queued emails use correct recipients and escaped content; successful sends are not repeated', async () => {
  const messages = [];
  await deliverPendingNotifications(async (notification, recipient) => messages.push(buildHomeworkEmail(notification, recipient)));
  assert.equal(messages.length, 3);
  assert.equal(messages.filter(message => message.to === users.student.email).length, 2);
  assert.equal(messages.filter(message => message.to === users.teacher.email).length, 1);
  assert(messages.every(message => !message.html.includes('<practice>')));
  assert(messages.every(message => message.html.includes('&lt;practice&gt;')));
  assert(messages.every(message => message.text.includes(`homework=${homeworkId}`)));
  await deliverPendingNotifications(async () => assert.fail('Already sent email was retried'));
  assert.equal(await Notification.countDocuments({ emailStatus: 'sent' }), 3);
});

test('SMTP failures retry without losing homework, and stop after three attempts', async () => {
  const notification = await Notification.findOne({ homework: homeworkId, type: 'assigned' });
  await Notification.updateOne({ _id: notification._id }, { $set: { emailStatus: 'queued', attempts: 0, nextAttemptAt: new Date(0) } });
  let attempts = 0;
  for (let index = 0; index < 3; index++) {
    await Notification.updateOne({ _id: notification._id }, { $set: { nextAttemptAt: new Date(0) } });
    await deliverPendingNotifications(async () => { attempts++; throw new Error('SMTP unavailable'); });
  }
  await deliverPendingNotifications(async () => { attempts++; });
  assert.equal(attempts, 3);
  assert.equal((await Notification.findById(notification._id)).emailStatus, 'failed');
  assert.equal((await Homework.findById(homeworkId)).status, 'reviewed');
});

test('unauthenticated realtime connections are rejected', async () => {
  const socket = io(environment.url, { auth: { token: 'invalid' }, reconnection: false, forceNew: true });
  sockets.push(socket);
  const [error] = await once(socket, 'connect_error');
  assert.equal(error.message, 'Authentication required.');
});
