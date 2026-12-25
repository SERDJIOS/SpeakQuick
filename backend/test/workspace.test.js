import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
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
const binary = (res, done) => {
  const chunks = [];
  res.on('data', chunk => chunks.push(chunk));
  res.on('end', () => done(null, Buffer.concat(chunks)));
};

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
  // Без абонемента запланированный урок есть в расписании, но оплаченных уроков ноль.
  assert.equal(teacherWorkspace.body.lessonsScheduled, 1);
  assert.equal(studentWorkspace.body.lessonsScheduled, 1);
  assert.equal(studentWorkspace.body.lessonsRemaining, 0);
  assert.equal(studentWorkspace.body.lessons[0].teacher.id, users.teacher.id);
  assert.equal(teacherWorkspace.body.lessons[0].student.id, users.student.id);
  assert.equal(unrelatedWorkspace.body.lessons.length, 0);

  await api.patch(`/api/workspace/lessons/${created.body.id}/status`).set(auth(users.student)).send({ status: 'completed' }).expect(403);
  await api.patch(`/api/workspace/lessons/${created.body.id}/status`).set(auth(users.otherTeacher)).send({ status: 'completed' }).expect(409);
  await api.patch(`/api/workspace/lessons/${created.body.id}/status`).set(auth(users.teacher)).send({ status: 'completed' }).expect(204);
  await api.patch(`/api/workspace/lessons/${created.body.id}/status`).set(auth(users.teacher)).send({ status: 'cancelled' }).expect(409);
  const completed = await api.get('/api/workspace').set(auth(users.student)).expect(200);
  assert.equal(completed.body.lessonsScheduled, 0);
  assert.equal(completed.body.lessons.length, 0);
  assert.equal(completed.body.balances[0].unpaidLessons, 1);

  // Календарь отдаёт и закрытые уроки, но только участникам и в ограниченном диапазоне.
  const range = { from: new Date(Date.now() - 86400000).toISOString(), to: new Date(Date.now() + 7 * 86400000).toISOString() };
  const calendar = await api.get('/api/workspace/lessons').query(range).set(auth(users.student)).expect(200);
  assert.equal(calendar.body.lessons.length, 1);
  assert.equal(calendar.body.lessons[0].status, 'completed');
  assert.equal(calendar.body.lessons[0].paidFromPackage, false);
  const unrelatedCalendar = await api.get('/api/workspace/lessons').query(range).set(auth(users.otherTeacher)).expect(200);
  assert.equal(unrelatedCalendar.body.lessons.length, 0);
  await api.get('/api/workspace/lessons').query({ from: range.from, to: new Date(Date.now() + 90 * 86400000).toISOString() }).set(auth(users.teacher)).expect(400);
  await api.get('/api/workspace/lessons').query({ from: 'soon', to: range.to }).set(auth(users.teacher)).expect(400);
  await api.get('/api/workspace/lessons').query(range).expect(401);
});

test('lesson packages: paid lessons are counted, consumed on completion and visible to both sides', async () => {
  const balanceOf = async user => (await api.get('/api/workspace').set(auth(user)).expect(200)).body;
  const pack = { studentId: users.student.id, lessonsTotal: 3, price: 120, currency: 'EUR' };

  await api.post('/api/workspace/packages').set(auth(users.student)).send(pack).expect(403);
  await api.post('/api/workspace/packages').set(auth(users.otherTeacher)).send(pack).expect(403);
  await api.post('/api/workspace/packages').set(auth(users.teacher)).send({ ...pack, lessonsTotal: 0 }).expect(400);
  await api.post('/api/workspace/packages').set(auth(users.teacher)).send({ ...pack, currency: 'BTC' }).expect(400);
  await api.post('/api/workspace/packages').set(auth(users.teacher)).send({ ...pack, price: -5 }).expect(400);

  // Неоплаченный абонемент виден обоим, но уроков на баланс не добавляет.
  const created = await api.post('/api/workspace/packages').set(auth(users.teacher)).send(pack).expect(201);
  let student = await balanceOf(users.student);
  assert.equal(student.lessonsRemaining, 0);
  assert.equal(student.balances[0].awaitingPayment, 3);
  assert.equal(student.balances[0].packages[0].status, 'pending');
  assert.equal(student.balances[0].counterpart.id, users.teacher.id);

  await api.patch(`/api/workspace/packages/${created.body.id}/paid`).set(auth(users.student)).expect(403);
  await api.patch(`/api/workspace/packages/${created.body.id}/paid`).set(auth(users.otherTeacher)).expect(409);
  await api.patch(`/api/workspace/packages/${created.body.id}/paid`).set(auth(users.teacher)).expect(204);
  await api.patch(`/api/workspace/packages/${created.body.id}/paid`).set(auth(users.teacher)).expect(409);

  // Урок, проведённый до оплаты, закрывается этим абонементом: 3 − 1 = 2.
  const teacher = await balanceOf(users.teacher);
  const row = teacher.balances.find(item => item.counterpart.id === users.student.id);
  assert.equal(row.remaining, 2);
  assert.equal(row.unpaidLessons, 0);
  assert.equal(row.awaitingPayment, 0);
  assert.equal(row.packages[0].lessonsUsed, 1);
  assert.ok(row.packages[0].paidAt);

  const lesson = await api.post('/api/workspace/lessons').set(auth(users.teacher)).send({
    studentId: users.student.id, startsAt: new Date(Date.now() + 3 * 86400000).toISOString(), durationMinutes: 45,
  }).expect(201);
  await api.patch(`/api/workspace/lessons/${lesson.body.id}/status`).set(auth(users.teacher)).send({ status: 'completed' }).expect(204);
  student = await balanceOf(users.student);
  assert.equal(student.lessonsRemaining, 1);
  assert.equal(student.balances[0].packages[0].lessonsUsed, 2);

  // Отменённый урок с абонемента не списывается.
  const cancelled = await api.post('/api/workspace/lessons').set(auth(users.teacher)).send({
    studentId: users.student.id, startsAt: new Date(Date.now() + 4 * 86400000).toISOString(), durationMinutes: 45,
  }).expect(201);
  await api.patch(`/api/workspace/lessons/${cancelled.body.id}/status`).set(auth(users.teacher)).send({ status: 'cancelled' }).expect(204);
  assert.equal((await balanceOf(users.student)).lessonsRemaining, 1);

  // Пустой неоплаченный абонемент удаляет только его учитель.
  const spare = await api.post('/api/workspace/packages').set(auth(users.teacher)).send({ ...pack, lessonsTotal: 5 }).expect(201);
  await api.delete(`/api/workspace/packages/${spare.body.id}`).set(auth(users.otherTeacher)).expect(409);
  await api.delete(`/api/workspace/packages/${spare.body.id}`).set(auth(users.teacher)).expect(204);

  const unrelated = await balanceOf(users.otherStudent);
  assert.equal(unrelated.balances.length, 0);
  assert.equal(unrelated.lessonsRemaining, 0);
});

test('course enrollment: site prices, pending package and notifications reach student and teacher', async () => {
  const catalog = await api.get('/api/catalog').expect(200);
  assert.equal(catalog.body.tracks.a1.lessons, 32);
  assert.equal(catalog.body.tracks.b1.lessons, 46);
  assert.equal(catalog.body.formats.pair.pricePerLesson, 15);

  // Новый ученик записывается на курс прямо при регистрации.
  const buyer = (await api.post('/api/auth/register').send({
    name: 'Course buyer', email: 'buyer@example.test', password: 'Buyer-password-123!',
    course: { language: 'german', track: 'b1' }, locale: 'ru',
  }).expect(201)).body;
  const buyerAuth = { Authorization: `Bearer ${buyer.token}` };
  // Неизвестный курс не создаёт аккаунт.
  await api.post('/api/auth/register').send({ name: 'Nobody', email: 'nobody@example.test', password: 'Nobody-password-123!', course: { language: 'german', track: 'b2' } }).expect(400);
  await api.post('/api/auth/login').send({ email: 'nobody@example.test', password: 'Nobody-password-123!' }).expect(401);

  const own = (await api.get('/api/workspace').set(buyerAuth).expect(200)).body;
  assert.equal(own.contacts[0].id, users.teacher.id);
  const [order] = own.balances[0].packages;
  assert.equal(order.status, 'pending');
  assert.equal(order.source, 'purchase');
  assert.deepEqual(order.course, { language: 'german', level: 'B1', track: 'b1', format: null });
  assert.equal(order.lessonsTotal, 46);
  assert.equal(order.price, 46 * 20);
  assert.equal(own.notifications[0].type, 'course_confirmed');
  assert.ok(own.notifications[0].message.includes('Немецкий B1 → B1.1 + B1.2') && own.notifications[0].message.includes('46 уроков'));

  const teacher = (await api.get('/api/workspace').set(auth(users.teacher)).expect(200)).body;
  assert.equal(teacher.balances.find(item => item.counterpart.id === buyer.user.id).awaitingPayment, 46);
  const booked = teacher.notifications.find(item => item.type === 'course_booked');
  assert.ok(booked.message.includes('Course buyer') && booked.message.includes('buyer@example.test'));
  const otherTeacher = (await api.get('/api/workspace').set(auth(users.otherTeacher)).expect(200)).body;
  assert.ok(!otherTeacher.balances.some(item => item.counterpart.id === buyer.user.id));

  // Уже вошедший ученик записывается со страницы курса; цену из запроса сервер игнорирует.
  await api.post('/api/workspace/purchases').send({ language: 'english', format: 'pair' }).expect(401);
  await api.post('/api/workspace/purchases').set(auth(users.teacher)).send({ language: 'english', format: 'pair' }).expect(403);
  await api.post('/api/workspace/purchases').set(buyerAuth).send({ language: 'latin', track: 'a1' }).expect(400);
  await api.post('/api/workspace/purchases').set(buyerAuth).send({ language: 'english', track: 'a1', format: 'pair' }).expect(400);
  await api.post('/api/workspace/purchases').set(buyerAuth).send({ language: 'english', format: 'pair', price: 1 }).expect(201);
  const pair = (await api.get('/api/workspace').set(buyerAuth).expect(200)).body.balances[0].packages.find(item => item.course?.format === 'pair');
  assert.equal(pair.price, 16 * 15);

  // После оплаты учитель отмечает заказ, и уроки появляются на балансе ученика.
  await api.patch(`/api/workspace/packages/${order.id}/paid`).set(auth(users.teacher)).expect(204);
  assert.equal((await api.get('/api/workspace').set(buyerAuth).expect(200)).body.lessonsRemaining, 46);

  // Не больше трёх неоплаченных записей подряд.
  await api.post('/api/workspace/purchases').set(buyerAuth).send({ language: 'spanish', track: 'a2' }).expect(201);
  await api.post('/api/workspace/purchases').set(buyerAuth).send({ language: 'spanish', format: 'group' }).expect(201);
  await api.post('/api/workspace/purchases').set(buyerAuth).send({ language: 'spanish', track: 'a1' }).expect(409);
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
  const before = await api.get('/api/workspace').set(auth(users.student)).expect(200);
  const teacherUpdated = once(teacherSocket, 'workspace:updated');
  const studentUpdated = once(studentSocket, 'workspace:updated');
  const result = await api.post('/api/workspace/homework').set(auth(users.teacher)).send({ studentId: users.student.id, title: 'Writing <practice>', instructions: 'Write two sentences.' }).expect(201);
  homeworkId = result.body.id;
  await Promise.all([teacherUpdated, studentUpdated]);
  assert.equal(unrelatedUpdates, 0);
  const own = await api.get('/api/workspace').set(auth(users.student)).expect(200);
  assert.equal(own.body.homework[0].id, homeworkId);
  // Ученик уже получал уведомления об уроках и абонементе; задание добавляет ровно одно.
  assert.equal(own.body.notifications.filter(item => item.homeworkId === homeworkId).length, 1);
  assert.equal(own.body.unreadCount, before.body.unreadCount + 1);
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
  const about = student.body.notifications.filter(item => item.homeworkId === homeworkId);
  assert.deepEqual(about.map(item => item.type), ['reviewed', 'assigned']);
  const notification = about[0];
  await api.patch(`/api/workspace/notifications/${notification.id}/read`).set(auth(users.otherStudent)).expect(404);
  await api.patch(`/api/workspace/notifications/${notification.id}/read`).set(auth(users.student)).expect(204);
  const read = await api.get('/api/workspace').set(auth(users.student)).expect(200);
  assert.equal(read.body.unreadCount, student.body.unreadCount - 1);
});

test('queued emails use correct recipients and escaped content; successful sends are not repeated', async () => {
  const sent = [];
  // Отправщик берёт до 20 писем за проход; в очереди есть и письма об уроках и абонементах.
  for (let pass = 0; pass < 10 && await Notification.exists({ emailStatus: 'queued' }); pass++) {
    await deliverPendingNotifications(async (notification, recipient) => sent.push(buildHomeworkEmail(notification, recipient)));
  }
  // В очереди есть и письма о записи на курс; здесь проверяем письма о домашнем задании.
  const messages = sent.filter(message => message.text.includes('homework='));
  assert.equal(messages.length, 3);
  assert.equal(messages.filter(message => message.to === users.student.email).length, 2);
  assert.equal(messages.filter(message => message.to === users.teacher.email).length, 1);
  assert(messages.every(message => !message.html.includes('<practice>')));
  assert(messages.every(message => message.html.includes('&lt;practice&gt;')));
  assert(messages.every(message => message.text.includes(`homework=${homeworkId}`)));
  await deliverPendingNotifications(async () => assert.fail('Already sent email was retried'));
  assert.equal(await Notification.countDocuments({ emailStatus: 'sent', homework: { $exists: true } }), 3);
});

test('SMTP failures retry without losing homework, and stop after three attempts', async () => {
  const notification = await Notification.findOne({ homework: homeworkId, type: 'assigned' });
  await Notification.updateOne({ _id: notification._id }, { $set: { emailStatus: 'queued', attempts: 0, nextAttemptAt: new Date(0) } });
  let attempts = 0;
  for (let index = 0; index < 3; index++) {
    await Notification.updateOne({ _id: notification._id }, { $set: { nextAttemptAt: new Date(0) } });
    await deliverPendingNotifications(async item => { if (item.id === notification.id) attempts++; throw new Error('SMTP unavailable'); });
  }
  await deliverPendingNotifications(async item => { if (item.id === notification.id) attempts++; });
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

test('any file type uploads; download links are scoped, short-lived and not login tokens', async () => {
  // Тип, который раньше отклонялся фильтром, теперь принимается.
  const content = Buffer.from('lesson archive bytes');
  const created = await api.post('/api/workspace/homework').set(auth(users.teacher))
    .field('studentId', users.student.id).field('title', 'Recordings archive').field('instructions', 'Watch all recordings.')
    .attach('attachment', content, { filename: 'Lessons week 1.7z', contentType: 'chemical/x-unknown' })
    .expect(201);
  const stored = await Homework.findById(created.body.id).lean();
  attachmentStorageName = stored.attachment.storageName;
  const linkPath = `/api/workspace/homework/${created.body.id}/attachments/${stored.attachment._id}/link`;

  await api.post(linkPath).set(auth(users.otherStudent)).expect(404);
  const { body } = await api.post(linkPath).set(auth(users.student)).expect(200);
  assert.match(body.url, /^\/api\/files\/[\w-]+\.[\w-]+\.[\w-]+$/);

  const file = await api.get(body.url).buffer(true).parse((res, done) => {
    const chunks = [];
    res.on('data', chunk => chunks.push(chunk));
    res.on('end', () => done(null, Buffer.concat(chunks)));
  }).expect(200);
  assert.match(file.headers['content-disposition'], /^attachment;.*Lessons week 1\.7z/);
  assert.equal(file.headers['content-type'], 'application/octet-stream');
  assert.deepEqual(file.body, content);

  // Ссылка подписана другим ключом и не открывает кабинет.
  await api.get('/api/workspace').set('Authorization', `Bearer ${body.url.split('/').pop()}`).expect(401);
  await api.get('/api/files/not-a-real-token').expect(410);
});

test('video attachments stream inline with range support; other files stay download-only', async () => {
  const video = Buffer.from('0123456789'.repeat(100));
  const created = await api.post('/api/workspace/homework').set(auth(users.teacher))
    .field('studentId', users.student.id).field('title', 'Lesson video').field('instructions', 'Watch it.')
    // Браузеры нередко отправляют .mov без MIME: тип определяется по расширению.
    .attach('attachment', video, { filename: 'Урок 1 — Übung.mov', contentType: 'application/octet-stream' })
    .expect(201);
  const stored = await Homework.findById(created.body.id).lean();
  assert.equal(stored.attachment.originalName, 'Урок 1 — Übung.mov');
  const linkPath = `/api/workspace/homework/${created.body.id}/attachments/${stored.attachment._id}/link`;
  const { body } = await api.post(linkPath).set(auth(users.student)).send({ purpose: 'stream' }).expect(200);

  const partial = await api.get(body.url).set('Range', 'bytes=10-19').expect(206);
  assert.equal(partial.headers['content-type'], 'video/mp4');
  assert.equal(partial.headers['content-range'], `bytes 10-19/${video.length}`);
  assert.match(partial.headers['content-disposition'], /^inline;/);
  assert.equal(partial.headers['cross-origin-resource-policy'], 'cross-origin');
  assert.equal(partial.text ?? partial.body.toString(), '0123456789');
  await unlink(join(homeworkUploadDir, stored.attachment.storageName));

  // Архив из предыдущего сценария нельзя открыть как встроенный ресурс.
  const archive = await Homework.findOne({ title: 'Recordings archive' }).lean();
  await api.post(`/api/workspace/homework/${archive._id}/attachments/${archive.attachment._id}/link`)
    .set(auth(users.student)).send({ purpose: 'stream' }).expect(400);
});

test('a student answers with a file; teacher and student can open or download it, others cannot', async () => {
  const created = await api.post('/api/workspace/homework').set(auth(users.teacher))
    .field('studentId', users.student.id).field('title', 'Essay as a document').field('instructions', 'Send your essay as a file.')
    .expect(201);
  const path = `/api/workspace/homework/${created.body.id}/submit`;
  // Ни текста, ни файла — ответ не принимается.
  await api.post(path).set(auth(users.student)).field('answer', '  ').expect(400);
  const pdf = Buffer.from('%PDF-1.4 essay');
  await api.post(path).set(auth(users.otherStudent)).attach('attachment', pdf, 'Чужое.pdf').expect(409);
  await api.post(path).set(auth(users.student))
    .attach('attachment', pdf, { filename: 'Эссе.pdf', contentType: 'application/pdf' }).expect(204);
  // Повторная отправка отклоняется, и её файл не остаётся на диске.
  const filesBefore = readdirSync(homeworkUploadDir).length;
  await api.post(path).set(auth(users.student)).attach('attachment', Buffer.from('again'), 'again.txt').expect(409);
  assert.equal(readdirSync(homeworkUploadDir).length, filesBefore);

  const teacher = await api.get('/api/workspace').set(auth(users.teacher)).expect(200);
  const item = teacher.body.homework.find(homework => homework.id === created.body.id);
  assert.equal(item.status, 'submitted');
  assert.equal(item.submission.answer, '');
  assert.equal(item.submission.attachment.name, 'Эссе.pdf');
  assert.equal(item.submission.attachment.size, pdf.length);
  assert.equal(item.submission.attachment.storageName, undefined);
  const linkPath = `/api/workspace/homework/${created.body.id}/attachments/${item.submission.attachment.id}/link`;
  await api.post(linkPath).set(auth(users.otherTeacher)).expect(404);
  await api.post(linkPath).set(auth(users.otherStudent)).expect(404);

  // Учитель открывает PDF прямо в браузере.
  const opened = await api.post(linkPath).set(auth(users.teacher)).send({ purpose: 'open' }).expect(200);
  const view = await api.get(opened.body.url).buffer(true).parse(binary).expect(200);
  assert.equal(view.headers['content-type'], 'application/pdf');
  assert.match(view.headers['content-disposition'], /^inline;/);
  assert.equal(view.headers['x-content-type-options'], 'nosniff');
  assert.deepEqual(view.body, pdf);
  // Ученик скачивает свой ответ.
  const saved = await api.post(linkPath).set(auth(users.student)).expect(200);
  const file = await api.get(saved.body.url).buffer(true).parse(binary).expect(200);
  assert.match(file.headers['content-disposition'], /^attachment;/);
  assert.deepEqual(file.body, pdf);

  // Текст и файл вместе тоже принимаются.
  const second = await api.post('/api/workspace/homework').set(auth(users.teacher))
    .field('studentId', users.student.id).field('title', 'Photo of the workbook').field('instructions', 'Page 12.').expect(201);
  await api.post(`/api/workspace/homework/${second.body.id}/submit`).set(auth(users.student))
    .field('answer', 'Exercise 3 is on the second photo.').attach('attachment', Buffer.from('jpeg'), 'IMG_0001.JPG').expect(204);
  const stored = await Homework.find({ _id: { $in: [created.body.id, second.body.id] } }).lean();
  assert.equal(stored.find(homework => homework.title === 'Photo of the workbook').submission.answer, 'Exercise 3 is on the second photo.');
  for (const homework of stored) await unlink(join(homeworkUploadDir, homework.submission.attachment.storageName));
});

test('only safe types open in the browser; a page disguised as a PDF is still downloaded', async () => {
  const files = [['scan.png', 'image/png'], ['notes.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'], ['page.html', 'application/octet-stream'], ['logo.svg', 'application/octet-stream']];
  for (const [name, expected] of files) {
    const created = await api.post('/api/workspace/homework').set(auth(users.teacher))
      .field('studentId', users.student.id).field('title', `Open ${name}`).field('instructions', 'Look.')
      .attach('attachment', Buffer.from('<script>alert(1)</script>'), { filename: name, contentType: 'application/pdf' }).expect(201);
    const stored = await Homework.findById(created.body.id).lean();
    const { body } = await api.post(`/api/workspace/homework/${created.body.id}/attachments/${stored.attachment._id}/link`)
      .set(auth(users.student)).send({ purpose: 'open' }).expect(200);
    const response = await api.get(body.url).buffer(true).parse(binary).expect(200);
    assert.equal(response.headers['content-type'], expected, name);
    assert.match(response.headers['content-disposition'], expected === 'application/octet-stream' ? /^attachment;/ : /^inline;/, name);
    await unlink(join(homeworkUploadDir, stored.attachment.storageName));
  }
});

test('with R2 configured, files live in the bucket and links point straight to it', async () => {
  const { env } = await import('../src/config/env.js');
  const storage = await import('../src/services/file-storage.service.js');
  const { S3Client } = await import('@aws-sdk/client-s3');
  const saved = { ...env.storage };
  const objects = new Map();
  const client = new S3Client({
    region: 'auto', endpoint: 'https://account.r2.cloudflarestorage.com', forcePathStyle: true,
    credentials: { accessKeyId: 'test-key', secretAccessKey: 'test-secret' },
  });
  // Поддельное хранилище в памяти: тест не ходит в сеть.
  client.send = async command => {
    const { Key, Body } = command.input;
    const kind = command.constructor.name;
    if (kind === 'PutObjectCommand') {
      // Небольшой файл библиотека передаёт одним куском, большой — потоком.
      if (Body instanceof Uint8Array) objects.set(Key, Buffer.from(Body));
      else {
        const chunks = [];
        for await (const chunk of Body) chunks.push(Buffer.from(chunk));
        objects.set(Key, Buffer.concat(chunks));
      }
      return {};
    }
    if (kind === 'HeadObjectCommand') {
      if (objects.has(Key)) return {};
      throw Object.assign(new Error('NotFound'), { name: 'NotFound', $metadata: { httpStatusCode: 404 } });
    }
    if (kind === 'DeleteObjectCommand') { objects.delete(Key); return {}; }
    if (kind === 'ListObjectsV2Command') {
      return { Contents: [...objects].map(([name, body]) => ({ Key: name, Size: body.length })), IsTruncated: false };
    }
    throw new Error(`Unexpected ${kind}`);
  };
  Object.assign(env.storage, { endpoint: 'https://account.r2.cloudflarestorage.com', bucket: 'speakquick-files', accessKeyId: 'test-key', secretAccessKey: 'test-secret' });
  storage.setStorageClientForTests(client);
  try {
    const pdf = Buffer.from('%PDF-1.4 worksheet');
    const created = await api.post('/api/workspace/homework').set(auth(users.teacher))
      .field('studentId', users.student.id).field('title', 'Cloud worksheet').field('instructions', 'Fill it in.')
      .attach('attachment', pdf, 'Рабочий лист.pdf').expect(201);
    const stored = await Homework.findById(created.body.id).lean();
    const key = `files/${stored.attachment.storageName}`;
    // Файл лежит в хранилище, а на диске сервера его нет.
    assert.deepEqual(objects.get(key), pdf);
    assert.equal(existsSync(join(homeworkUploadDir, stored.attachment.storageName)), false);

    const linkPath = `/api/workspace/homework/${created.body.id}/attachments/${stored.attachment._id}/link`;
    await api.post(linkPath).set(auth(users.otherStudent)).expect(404);
    const opened = new URL((await api.post(linkPath).set(auth(users.student)).send({ purpose: 'open' }).expect(200)).body.url);
    assert.equal(opened.origin, 'https://account.r2.cloudflarestorage.com');
    assert.equal(opened.pathname, `/speakquick-files/${key}`);
    assert.match(opened.searchParams.get('response-content-disposition'), /^inline;.*filename\*=UTF-8''%D0%A0/);
    assert.equal(opened.searchParams.get('response-content-type'), 'application/pdf');
    assert.equal(opened.searchParams.get('X-Amz-Expires'), '3600');
    const download = new URL((await api.post(linkPath).set(auth(users.teacher)).expect(200)).body.url);
    assert.match(download.searchParams.get('response-content-disposition'), /^attachment;/);
    assert.equal(download.searchParams.get('response-content-type'), 'application/octet-stream');

    // Ответ ученика тоже уходит в хранилище; отклонённая повторная отправка там не остаётся.
    const submit = `/api/workspace/homework/${created.body.id}/submit`;
    await api.post(submit).set(auth(users.student)).attach('attachment', Buffer.from('answer'), 'Ответ.docx').expect(204);
    const before = objects.size;
    await api.post(submit).set(auth(users.student)).attach('attachment', Buffer.from('again'), 'again.docx').expect(409);
    assert.equal(objects.size, before);
    const answered = await Homework.findById(created.body.id).lean();
    assert.ok(objects.has(`files/${answered.submission.attachment.storageName}`));

    // Хранилище заполнено до лимита: новый файл отклоняется и не остаётся ни в бакете, ни на диске.
    const used = [...objects.values()].reduce((sum, body) => sum + body.length, 0);
    env.storage.limitBytes = used + 10;
    const objectsBefore = objects.size;
    const tempBefore = readdirSync(homeworkUploadDir).length;
    const full = await api.post('/api/workspace/materials').set(auth(users.teacher))
      .field('studentId', users.student.id).field('title', 'Too big').attach('attachment', Buffer.alloc(100), 'big.mp4').expect(507);
    assert.match(full.body.message, /storage is full/);
    assert.equal(objects.size, objectsBefore);
    assert.equal(readdirSync(homeworkUploadDir).length, tempBefore);
    env.storage.limitBytes = saved.limitBytes;

    // Файл пропал из хранилища — понятная ошибка вместо битой ссылки.
    objects.delete(key);
    const missing = await api.post(linkPath).set(auth(users.student)).expect(404);
    assert.match(missing.body.message, /no longer on the server/);
  } finally {
    Object.assign(env.storage, saved);
    storage.setStorageClientForTests(null);
  }
});

test('profile photo is validated, shown to the linked teacher and can be removed', async () => {
  // Минимальный валидный PNG 1×1.
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  await api.put('/api/auth/me/avatar').send({ image: png }).expect(401);
  await api.put('/api/auth/me/avatar').set(auth(users.student)).send({ image: 'data:image/png;base64,' + Buffer.from('<svg/>').toString('base64') }).expect(400);
  await api.put('/api/auth/me/avatar').set(auth(users.student)).send({ image: 'data:image/svg+xml;base64,PHN2Zy8+' }).expect(400);

  const saved = await api.put('/api/auth/me/avatar').set(auth(users.student)).send({ image: png }).expect(200);
  const version = saved.body.user.avatarVersion;
  assert.ok(version > 0);

  const photo = await api.get(`/api/users/${users.student.id}/avatar?v=${version}`).expect(200);
  assert.equal(photo.headers['content-type'], 'image/png');
  assert.equal(photo.headers['cross-origin-resource-policy'], 'cross-origin');
  assert.match(photo.headers['cache-control'], /immutable/);

  // Учитель видит фото ученика через контакты кабинета, двоичные данные в ответ не попадают.
  const workspace = await api.get('/api/workspace').set(auth(users.teacher)).expect(200);
  const contact = workspace.body.contacts.find(item => item.id === users.student.id);
  assert.equal(contact.avatarVersion, version);
  assert.ok(!JSON.stringify(workspace.body).includes('iVBORw0KGgo'));

  const renamed = await api.patch('/api/auth/me').set(auth(users.student)).send({ name: '  Leo Martin  ' }).expect(200);
  assert.equal(renamed.body.user.name, 'Leo Martin');
  await api.patch('/api/auth/me').set(auth(users.student)).send({ name: 'L' }).expect(400);

  await api.delete('/api/auth/me/avatar').set(auth(users.student)).expect(200);
  await api.get(`/api/users/${users.student.id}/avatar`).expect(404);
  await api.get('/api/users/not-an-id/avatar').expect(400);
});

test('trial lesson: registration books one 50% lesson, links the teacher and notifies both by email', async () => {
  // Без языка запись не проходит, и аккаунт не создаётся.
  await api.post('/api/auth/register').send({ name: 'Trial student', email: 'trial@example.test', password: 'Trial-password-123!', trial: true }).expect(400);
  await api.post('/api/auth/login').send({ email: 'trial@example.test', password: 'Trial-password-123!' }).expect(401);

  const trial = (await api.post('/api/auth/register').send({
    name: 'Trial student', email: 'trial@example.test', password: 'Trial-password-123!', trial: true, language: 'german', locale: 'ru',
  }).expect(201)).body;
  const trialAuth = { Authorization: `Bearer ${trial.token}` };

  const own = (await api.get('/api/workspace').set(trialAuth).expect(200)).body;
  assert.equal(own.contacts[0].id, users.teacher.id);
  const [lesson] = own.balances[0].packages;
  assert.equal(lesson.source, 'trial');
  assert.equal(lesson.lessonsTotal, 1);
  assert.equal(lesson.price, 10);
  assert.equal(lesson.status, 'pending');
  assert.equal(lesson.course.language, 'german');
  assert.equal(own.notifications.length, 1);
  assert.equal(own.notifications[0].type, 'trial_confirmed');
  assert.equal(own.notifications[0].homeworkId, null);
  assert.equal(own.notifications[0].title, 'Вы записаны на пробное занятие');

  const teacher = (await api.get('/api/workspace').set(auth(users.teacher)).expect(200)).body;
  const booked = teacher.notifications.find(item => item.type === 'trial_booked');
  assert.ok(booked.message.includes('Trial student') && booked.message.includes('trial@example.test') && booked.message.includes('немецкий'));
  assert.equal(teacher.balances.find(item => item.counterpart.id === trial.user.id).awaitingPayment, 1);
  const otherTeacher = (await api.get('/api/workspace').set(auth(users.otherTeacher)).expect(200)).body;
  assert.ok(!otherTeacher.notifications.some(item => item.type === 'trial_booked'));

  // Письма уходят и ученику, и преподавателю, со ссылкой в кабинет, а не на домашнее задание.
  const messages = [];
  await deliverPendingNotifications(async (notification, recipient) => messages.push(buildHomeworkEmail(notification, recipient)));
  const studentMail = messages.find(message => message.to === 'trial@example.test');
  const teacherMail = messages.find(message => message.to === users.teacher.email && message.subject.includes('Новое пробное занятие'));
  assert.ok(studentMail && teacherMail);
  assert.ok(studentMail.html.includes('Открыть кабинет') && studentMail.text.includes('/student'));
  assert.ok(teacherMail.text.includes('/teacher') && !teacherMail.text.includes('homework='));

  // Скидка — один раз на ученика; учитель записаться не может.
  await api.post('/api/workspace/trial').set(trialAuth).send({ language: 'english' }).expect(409);
  await api.post('/api/workspace/trial').set(auth(users.teacher)).send({ language: 'english' }).expect(403);

  // Уже зарегистрированный ученик записывается из кабинета.
  await api.post('/api/workspace/trial').set(auth(users.otherStudent)).send({ language: 'latin' }).expect(400);
  await api.post('/api/workspace/trial').set(auth(users.otherStudent)).send({ language: 'spanish', locale: 'es' }).expect(201);
  await api.post('/api/workspace/trial').set(auth(users.otherStudent)).send({ language: 'spanish' }).expect(409);
  const other = (await api.get('/api/workspace').set(auth(users.otherStudent)).expect(200)).body;
  assert.ok(other.balances.some(item => item.packages.some(pkg => pkg.source === 'trial' && pkg.course.language === 'spanish')));
  assert.ok(other.notifications.some(item => item.title === 'Tienes reservada una clase de prueba'));
});

test('startup replaces the old notification index so trial notifications do not collide', async () => {
  const { initializeWorkspace } = await import('../src/services/workspace.service.js');
  await Notification.collection.dropIndex('homework_1_type_1');
  await Notification.collection.createIndex({ homework: 1, type: 1 }, { unique: true, name: 'homework_1_type_1' }).catch(() => {});
  await initializeWorkspace();
  const index = (await Notification.collection.indexes()).find(item => item.name === 'homework_1_type_1');
  assert.ok(index.unique && index.partialFilterExpression);
});

test('contact form: a visitor question reaches the teacher workspace and email with reply-to; spam is limited', async () => {
  const { ContactMessage } = await import('../src/models/ContactMessage.js');
  const send = body => api.post('/api/contact').send(body);
  await send({ name: 'Ann', email: 'ann@example.test', message: '' }).expect(400);
  await send({ name: 'Ann', email: 'not-an-email', message: 'Hello' }).expect(400);
  // Бот заполнил скрытое поле: ответ успешный, но ничего не сохраняется.
  await send({ name: 'Bot', email: 'bot@example.test', message: 'Buy now', website: 'https://spam.test' }).expect(201);
  assert.equal(await ContactMessage.countDocuments(), 0);

  await send({ name: 'Ann Visitor', email: 'Ann@Example.test', message: 'Do you teach <b>B2</b> German on weekends?', locale: 'de' }).expect(201);
  assert.equal(await ContactMessage.countDocuments(), 1);
  const teacher = (await api.get('/api/workspace').set(auth(users.teacher)).expect(200)).body;
  const question = teacher.notifications.find(item => item.type === 'contact_message');
  assert.equal(question.title, 'Новый вопрос с сайта');
  assert.ok(question.message.includes('Ann Visitor') && question.message.includes('ann@example.test') && question.message.includes('weekends'));
  const otherTeacher = (await api.get('/api/workspace').set(auth(users.otherTeacher)).expect(200)).body;
  assert.ok(!otherTeacher.notifications.some(item => item.type === 'contact_message'));

  const messages = [];
  await deliverPendingNotifications(async (notification, recipient) => messages.push(buildHomeworkEmail(notification, recipient)));
  const mail = messages.find(message => message.subject.includes('Новый вопрос с сайта'));
  // Письмо уходит на адрес для вопросов с сайта (CONTACT_EMAIL), а не обязательно на почту аккаунта.
  const { env } = await import('../src/config/env.js');
  assert.equal(mail.to, env.contactEmail);
  assert.equal(mail.replyTo, 'ann@example.test');
  assert.ok(mail.html.includes('&lt;b&gt;B2&lt;/b&gt;') && !mail.html.includes('<b>B2</b>'));

  // Пятое сообщение ещё проходит, шестое за 15 минут — нет.
  await send({ name: 'Ann Visitor', email: 'ann@example.test', message: 'One more question' }).expect(201);
  await send({ name: 'Ann Visitor', email: 'ann@example.test', message: 'And another' }).expect(429);
});

test('groups: teacher groups linked students and one assignment reaches every member separately', async () => {
  const teacherAuth = auth(users.teacher);
  // Второй ученик для группы, связанный с учителем.
  const second = (await api.post('/api/auth/register').send({ name: 'Group member', email: 'member@example.test', password: 'Member-password-123!' }).expect(201)).body;
  await api.post('/api/workspace/students').set(teacherAuth).send({ email: 'member@example.test' }).expect(201);

  await api.post('/api/workspace/groups').set(auth(users.student)).send({ name: 'X', studentIds: [users.student.id] }).expect(403);
  await api.post('/api/workspace/groups').set(teacherAuth).send({ name: 'Empty', studentIds: [] }).expect(400);
  // Чужого ученика в группу добавить нельзя.
  const stranger = (await api.post('/api/auth/register').send({ name: 'Stranger', email: 'stranger@example.test', password: 'Stranger-password-123!' }).expect(201)).body;
  await api.post('/api/workspace/groups').set(teacherAuth).send({ name: 'Foreign', studentIds: [stranger.user.id] }).expect(403);
  const { id: groupId } = (await api.post('/api/workspace/groups').set(teacherAuth).send({ name: 'German A1 evening', studentIds: [users.student.id, second.user.id] }).expect(201)).body;

  let workspace = (await api.get('/api/workspace').set(teacherAuth).expect(200)).body;
  const group = workspace.groups.find(item => item.id === groupId);
  assert.equal(group.name, 'German A1 evening');
  assert.deepEqual(group.students.sort(), [users.student.id, second.user.id].sort());
  // Другой учитель и ученики группы не видят.
  assert.equal((await api.get('/api/workspace').set(auth(users.otherTeacher)).expect(200)).body.groups.length, 0);
  assert.equal((await api.get('/api/workspace').set(auth(users.student)).expect(200)).body.groups.length, 0);
  await api.patch(`/api/workspace/groups/${groupId}`).set(auth(users.otherTeacher)).send({ name: 'Stolen', studentIds: [users.student.id] }).expect(403);

  // Одно задание группе: у каждого участника своё задание и уведомление.
  const sent = (await api.post('/api/workspace/homework').set(teacherAuth)
    .field('groupId', groupId).field('title', 'Group reading').field('instructions', 'Read chapter 2.')
    .field('resourceUrl', 'https://example.test/chapter-2').expect(201)).body;
  assert.equal(sent.count, 2);
  for (const member of [users.student, { token: second.token }]) {
    const own = (await api.get('/api/workspace').set(auth(member)).expect(200)).body;
    const item = own.homework.find(entry => entry.title === 'Group reading');
    assert.ok(item && item.resourceUrl === 'https://example.test/chapter-2');
    assert.ok(own.notifications.some(entry => entry.homeworkId === item.id));
  }
  await api.post('/api/workspace/homework').set(auth(users.otherTeacher)).field('groupId', groupId).field('title', 'X').field('instructions', 'Y').expect(404);

  await api.patch(`/api/workspace/groups/${groupId}`).set(teacherAuth).send({ name: 'German A1', studentIds: [second.user.id] }).expect(204);
  workspace = (await api.get('/api/workspace').set(teacherAuth).expect(200)).body;
  assert.deepEqual(workspace.groups.find(item => item.id === groupId).students, [second.user.id]);
  await api.delete(`/api/workspace/groups/${groupId}`).set(auth(users.otherTeacher)).expect(404);
  await api.delete(`/api/workspace/groups/${groupId}`).set(teacherAuth).expect(204);
  assert.ok(!(await api.get('/api/workspace').set(teacherAuth).expect(200)).body.groups.some(item => item.id === groupId));
  // Задания участников остаются после удаления группы.
  assert.ok((await api.get('/api/workspace').set({ Authorization: `Bearer ${second.token}` }).expect(200)).body.homework.some(entry => entry.title === 'Group reading'));
});

test('materials: separate from homework, sent to a student or group, downloadable only by recipients', async () => {
  const teacherAuth = auth(users.teacher);
  const before = (await api.get('/api/workspace').set(auth(users.student)).expect(200)).body;
  // Без файла, ссылки и записи материал не отправляется.
  await api.post('/api/workspace/materials').set(teacherAuth).field('studentId', users.student.id).field('title', 'Empty').expect(400);
  await api.post('/api/workspace/materials').set(auth(users.student)).field('studentId', users.student.id).field('title', 'X').field('resourceUrl', 'https://example.test').expect(403);

  const sent = (await api.post('/api/workspace/materials').set(teacherAuth)
    .field('studentId', users.student.id).field('title', 'Irregular verbs').field('note', 'Use it before Friday.')
    .field('resourceUrl', 'https://example.test/verbs')
    .attach('attachment', Buffer.from('verb list'), 'verbs.txt').expect(201)).body;
  assert.equal(sent.count, 1);

  const own = (await api.get('/api/workspace').set(auth(users.student)).expect(200)).body;
  // Материал не попадает в домашние задания.
  assert.equal(own.homework.length, before.homework.length);
  const material = own.materials.find(item => item.id === sent.id);
  assert.equal(material.title, 'Irregular verbs');
  assert.equal(material.note, 'Use it before Friday.');
  assert.equal(material.attachment.name, 'verbs.txt');
  assert.ok(own.notifications.some(item => item.type === 'material_shared' && item.materialId === sent.id && item.homeworkId === null));

  // Файл скачивают ученик и учитель; чужой ученик — нет.
  const path = `/api/workspace/materials/${sent.id}/attachments/${material.attachment.id}`;
  assert.equal((await api.get(path).set(auth(users.student)).expect(200)).text, 'verb list');
  await api.get(path).set(teacherAuth).expect(200);
  await api.get(path).set(auth(users.otherStudent)).expect(404);
  const { url } = (await api.post(`${path}/link`).set(auth(users.student)).send({}).expect(200)).body;
  const viaLink = await api.get(url).buffer(true).parse((res, done) => { const parts = []; res.on('data', part => parts.push(part)); res.on('end', () => done(null, Buffer.concat(parts))); }).expect(200);
  assert.equal(viaLink.body.toString(), 'verb list');
  const { storageName } = (await (await import('../src/models/Material.js')).Material.findById(sent.id).lean()).attachment;

  // Учитель видит отправленный материал и может его удалить — у ученика он исчезает вместе с уведомлением.
  assert.ok((await api.get('/api/workspace').set(teacherAuth).expect(200)).body.materials.some(item => item.id === sent.id));
  await api.delete(`/api/workspace/materials/${sent.id}`).set(auth(users.otherTeacher)).expect(404);
  await api.delete(`/api/workspace/materials/${sent.id}`).set(teacherAuth).expect(204);
  const after = (await api.get('/api/workspace').set(auth(users.student)).expect(200)).body;
  assert.ok(!after.materials.some(item => item.id === sent.id));
  assert.ok(!after.notifications.some(item => item.materialId === sent.id));
  // Файл, на который больше ничто не ссылается, удаляется с диска.
  const { access } = await import('node:fs/promises');
  await assert.rejects(access(join(homeworkUploadDir, storageName)));
});

test('teacher renames a material and replaces its file without sending it again', async () => {
  const teacherAuth = auth(users.teacher);
  const { Material } = await import('../src/models/Material.js');
  const send = async title => (await api.post('/api/workspace/materials').set(teacherAuth)
    .field('studentId', users.student.id).field('title', title)
    .attach('attachment', Buffer.from('old text'), 'old.txt').expect(201)).body.id;
  const id = await send('Present Simple');
  const oldName = (await Material.findById(id).lean()).attachment.storageName;
  const notificationsBefore = (await api.get('/api/workspace').set(auth(users.student)).expect(200)).body.notifications.length;

  // Только учитель-владелец; пустой запрос не проходит.
  await api.patch(`/api/workspace/materials/${id}`).set(auth(users.student)).field('title', 'X').expect(403);
  await api.patch(`/api/workspace/materials/${id}`).set(auth(users.otherTeacher)).field('title', 'X').expect(404);
  await api.patch(`/api/workspace/materials/${id}`).set(teacherAuth).field('title', '').expect(400);
  await api.patch('/api/workspace/materials/not-an-id').set(teacherAuth).field('title', 'X').expect(400);

  // Новое название, файл прежний.
  await api.patch(`/api/workspace/materials/${id}`).set(teacherAuth).field('title', 'Present Simple — rules').expect(204);
  let material = (await api.get('/api/workspace').set(auth(users.student)).expect(200)).body.materials.find(item => item.id === id);
  assert.equal(material.title, 'Present Simple — rules');
  assert.equal(material.attachment.name, 'old.txt');

  // Новый файл: ученик скачивает уже его, старый удалён из хранилища, уведомлений не прибавилось.
  await api.patch(`/api/workspace/materials/${id}`).set(teacherAuth).attach('attachment', Buffer.from('new text'), 'new.txt').expect(204);
  const workspace = (await api.get('/api/workspace').set(auth(users.student)).expect(200)).body;
  material = workspace.materials.find(item => item.id === id);
  assert.equal(material.title, 'Present Simple — rules');
  assert.equal(material.attachment.name, 'new.txt');
  assert.equal(workspace.notifications.length, notificationsBefore);
  const download = await api.get(`/api/workspace/materials/${id}/attachments/${material.attachment.id}`).set(auth(users.student)).expect(200);
  assert.equal(download.text, 'new text');
  const { access } = await import('node:fs/promises');
  await assert.rejects(access(join(homeworkUploadDir, oldName)));

  // Копии (материал группы) меняются вместе; чужой материал в списке копий — отказ, ничего не меняется.
  const second = await send('Copy');
  await api.patch(`/api/workspace/materials/${id}`).set(teacherAuth).field('title', 'Shared').field('copies', second).expect(204);
  assert.deepEqual((await Material.find({ _id: { $in: [id, second] } }).lean()).map(item => item.title), ['Shared', 'Shared']);
  const foreign = (await Material.create({ teacher: users.otherTeacher.id, student: users.student.id, title: 'Foreign', resourceUrl: 'https://example.test' })).id;
  await api.patch(`/api/workspace/materials/${id}`).set(teacherAuth).field('title', 'Hijack').field('copies', foreign).expect(404);
  assert.equal((await Material.findById(foreign).lean()).title, 'Foreign');
  assert.equal((await Material.findById(id).lean()).title, 'Shared');
});

test('notifications: subject and actor are shown; one or all can be read and cleared without losing emails', async () => {
  const homework = await Homework.findById(homeworkId).lean();
  const before = await api.get('/api/workspace').set(auth(users.teacher)).expect(200);
  const answer = before.body.notifications.find(item => item.type === 'submitted' && item.homeworkId === homeworkId);
  assert.ok(answer, 'teacher sees the student answer');
  assert.equal(answer.subject, homework.title);
  assert.ok(answer.actorName);
  assert.match(answer.message, /ответ на задание/);
  const studentBefore = await api.get('/api/workspace').set(auth(users.student)).expect(200);
  const stored = await Notification.countDocuments({ recipient: (await Notification.findById(answer.id)).recipient });

  // Чужое уведомление убрать нельзя; своё исчезает из кабинета, но остаётся в базе с письмом.
  await api.delete(`/api/workspace/notifications/${answer.id}`).set(auth(users.student)).expect(404);
  await api.delete(`/api/workspace/notifications/${answer.id}`).set(auth(users.teacher)).expect(204);
  await api.delete(`/api/workspace/notifications/${answer.id}`).set(auth(users.teacher)).expect(404);
  const dismissed = await Notification.findById(answer.id).lean();
  assert.ok(dismissed.dismissedAt);
  assert.ok(dismissed.readAt);
  const afterOne = await api.get('/api/workspace').set(auth(users.teacher)).expect(200);
  assert.equal(afterOne.body.notifications.some(item => item.id === answer.id), false);
  assert.equal(afterOne.body.notifications.length, before.body.notifications.length - 1);

  await api.patch('/api/workspace/notifications/read-all').set(auth(users.teacher)).expect(204);
  const afterRead = await api.get('/api/workspace').set(auth(users.teacher)).expect(200);
  assert.equal(afterRead.body.unreadCount, 0);
  assert.equal(afterRead.body.notifications.length, afterOne.body.notifications.length);

  await api.delete('/api/workspace/notifications').set(auth(users.teacher)).expect(204);
  const cleared = await api.get('/api/workspace').set(auth(users.teacher)).expect(200);
  assert.equal(cleared.body.notifications.length, 0);
  assert.equal(cleared.body.unreadCount, 0);
  assert.equal(await Notification.countDocuments({ recipient: dismissed.recipient }), stored);

  // У ученика уведомления не тронуты.
  const studentAfter = await api.get('/api/workspace').set(auth(users.student)).expect(200);
  assert.equal(studentAfter.body.notifications.length, studentBefore.body.notifications.length);
});

test('every action notifies the other side in their language and time zone, by email too', async () => {
  // Сайт сохраняет язык и часовой пояс ученика; неверные значения отклоняются.
  await api.patch('/api/auth/me').set(auth(users.student)).send({ locale: 'xx' }).expect(400);
  await api.patch('/api/auth/me').set(auth(users.student)).send({ timeZone: 'Mars/Base' }).expect(400);
  const me = await api.patch('/api/auth/me').set(auth(users.student)).send({ locale: 'de', timeZone: 'Europe/Berlin' }).expect(200);
  assert.equal(me.body.user.locale, 'de');
  assert.equal(me.body.user.timeZone, 'Europe/Berlin');
  const latest = async (user, type) => (await api.get('/api/workspace').set(auth(user)).expect(200)).body.notifications.find(item => item.type === type);

  // Урок: назначен — со временем по часам ученика, затем отменён.
  const lesson = await api.post('/api/workspace/lessons').set(auth(users.teacher))
    .send({ studentId: users.student.id, startsAt: '2030-01-15T10:00:00.000Z', durationMinutes: 45, zoomUrl: 'https://zoom.us/j/555' }).expect(201);
  const scheduled = await latest(users.student, 'lesson_scheduled');
  assert.equal(scheduled.title, 'Neue Lektion geplant');
  assert.match(scheduled.message, /11:00/);
  assert.match(scheduled.message, /45 Min/);
  assert.match(scheduled.message, /zoom\.us\/j\/555/);
  await api.patch(`/api/workspace/lessons/${lesson.body.id}/status`).set(auth(users.teacher)).send({ status: 'cancelled' }).expect(204);
  assert.equal((await latest(users.student, 'lesson_cancelled')).title, 'Lektion abgesagt');

  // Абонемент: добавлен с ожиданием оплаты, затем оплата подтверждена.
  const lessonPackage = await api.post('/api/workspace/packages').set(auth(users.teacher))
    .send({ studentId: users.student.id, lessonsTotal: 4, price: 88, currency: 'EUR' }).expect(201);
  assert.match((await latest(users.student, 'package_added')).message, /4 Lektionen.*Zahlung ausstehend/);
  await api.patch(`/api/workspace/packages/${lessonPackage.body.id}/paid`).set(auth(users.teacher)).expect(204);
  assert.equal((await latest(users.student, 'payment_confirmed')).title, 'Zahlung erhalten');

  // Новый ученик без записи: преподаватель узнаёт о регистрации, ученик — о том, что его добавили (один раз).
  const fresh = await api.post('/api/auth/register').send({ name: 'Lucía Gómez', email: 'lucia@example.test', password: 'long-password-1', locale: 'es' }).expect(201);
  const registered = await latest(users.teacher, 'student_registered');
  assert.equal(registered.title, 'Новый ученик');
  assert.match(registered.message, /lucia@example\.test/);
  await api.post('/api/workspace/students').set(auth(users.teacher)).send({ email: 'lucia@example.test' }).expect(201);
  await api.post('/api/workspace/students').set(auth(users.teacher)).send({ email: 'lucia@example.test' }).expect(201);
  const freshUser = { token: fresh.body.token };
  const linked = (await api.get('/api/workspace').set(auth(freshUser)).expect(200)).body.notifications.filter(item => item.type === 'student_linked');
  assert.equal(linked.length, 1);
  assert.equal(linked[0].title, 'Ya tienes profesor');

  // Письма: тот же текст и кнопка на языке получателя.
  const sent = [];
  for (let pass = 0; pass < 10 && await Notification.exists({ emailStatus: 'queued' }); pass++) {
    await deliverPendingNotifications(async (notification, recipient) => sent.push(buildHomeworkEmail(notification, recipient)));
  }
  const lessonEmail = sent.find(message => message.subject === 'SpeakQuick: Neue Lektion geplant');
  assert.equal(lessonEmail.to, users.student.email);
  assert.match(lessonEmail.text, /Lernbereich öffnen/);
  const teacherEmail = sent.find(message => message.subject === 'SpeakQuick: Новый ученик');
  assert.equal(teacherEmail.to, users.teacher.email);
  assert.match(teacherEmail.text, /Открыть кабинет/);
  assert.ok(sent.find(message => message.to === 'lucia@example.test' && message.subject === 'SpeakQuick: Ya tienes profesor'));
});

test('teacher removes a student from the list and groups; history stays and re-adding restores it', async () => {
  const teacherAuth = auth(users.teacher);
  await api.post('/api/workspace/students').set(teacherAuth).send({ email: users.otherStudent.email }).expect(201);
  const group = await api.post('/api/workspace/groups').set(teacherAuth).send({ name: 'Removal check', studentIds: [users.student.id, users.otherStudent.id] }).expect(201);
  const homework = await api.post('/api/workspace/homework').set(teacherAuth).send({ studentId: users.otherStudent.id, title: 'Kept after removal', instructions: 'Stays in history.' }).expect(201);

  await api.delete(`/api/workspace/students/${users.otherStudent.id}`).set(auth(users.student)).expect(403);
  await api.delete(`/api/workspace/students/${users.otherStudent.id}`).set(auth(users.otherTeacher)).expect(404);
  await api.delete(`/api/workspace/students/${users.otherStudent.id}`).set(teacherAuth).expect(204);
  await api.delete(`/api/workspace/students/${users.otherStudent.id}`).set(teacherAuth).expect(404);

  const workspace = await api.get('/api/workspace').set(teacherAuth).expect(200);
  assert.ok(!workspace.body.contacts.some(contact => contact.id === users.otherStudent.id));
  assert.deepEqual(workspace.body.groups.find(item => item.id === group.body.id).students, [users.student.id]);
  await api.post('/api/workspace/homework').set(teacherAuth).send({ studentId: users.otherStudent.id, title: 'Not allowed', instructions: 'Unlinked.' }).expect(403);
  assert.ok(await Homework.exists({ _id: homework.body.id }));

  await api.post('/api/workspace/students').set(teacherAuth).send({ email: users.otherStudent.email }).expect(201);
  const again = await api.get('/api/workspace').set(teacherAuth).expect(200);
  assert.ok(again.body.contacts.some(contact => contact.id === users.otherStudent.id));
  await api.delete(`/api/workspace/groups/${group.body.id}`).set(teacherAuth).expect(204);
});

test('a self-registered student appears as a request; the teacher adds or declines it with one button', async () => {
  const teacherAuth = auth(users.teacher);
  const register = async email => (await api.post('/api/auth/register').send({ name: 'Request ' + email, email, password: 'Request-pass-123!' }).expect(201)).body.user.id;
  const requests = async () => (await api.get('/api/workspace').set(teacherAuth).expect(200)).body.studentRequests.map(item => item.id);
  const first = await register('request-one@example.test');
  const second = await register('request-two@example.test');
  assert.ok((await requests()).includes(first));
  assert.ok((await requests()).includes(second));
  const studentView = await api.get('/api/workspace').set(auth(users.student)).expect(200);
  assert.equal(studentView.body.studentRequests, undefined);

  await api.post(`/api/workspace/requests/${first}/accept`).set(auth(users.student)).expect(403);
  await api.post(`/api/workspace/requests/${users.teacher.id}/accept`).set(teacherAuth).expect(404);
  await api.post(`/api/workspace/requests/${first}/accept`).set(teacherAuth).expect(201);
  const workspace = await api.get('/api/workspace').set(teacherAuth).expect(200);
  assert.ok(workspace.body.contacts.some(contact => contact.id === first));
  assert.ok(!workspace.body.studentRequests.some(item => item.id === first));
  // Принятый одним учителем ученик пропадает из заявок и у других.
  const other = await api.get('/api/workspace').set(auth(users.otherTeacher)).expect(200);
  assert.ok(!other.body.studentRequests.some(item => item.id === first));

  await api.delete(`/api/workspace/requests/${second}`).set(teacherAuth).expect(204);
  assert.ok(!(await requests()).includes(second));
  // Добавить по email всё равно можно, а убранный из списка ученик не возвращается в заявки.
  await api.post('/api/workspace/students').set(teacherAuth).send({ email: 'request-two@example.test' }).expect(201);
  await api.delete(`/api/workspace/students/${second}`).set(teacherAuth).expect(204);
  assert.ok(!(await requests()).includes(second));
});

test('teacher finishes a paid package by hand: all its lessons count as used, nothing else changes', async () => {
  const teacherAuth = auth(users.teacher);
  const rowOf = async () => (await api.get('/api/workspace').set(teacherAuth).expect(200)).body
    .balances.find(item => item.counterpart.id === users.student.id);
  const created = await api.post('/api/workspace/packages').set(teacherAuth)
    .send({ studentId: users.student.id, lessonsTotal: 5, price: 70, currency: 'EUR' }).expect(201);
  const path = `/api/workspace/packages/${created.body.id}/finish`;

  // Неоплаченный абонемент закрыть нельзя: сначала оплата.
  await api.patch(path).set(teacherAuth).expect(409);
  await api.patch(`/api/workspace/packages/${created.body.id}/paid`).set(teacherAuth).expect(204);
  const before = await rowOf();
  const fresh = before.packages.find(item => item.id === created.body.id);
  const left = fresh.lessonsTotal - fresh.lessonsUsed;
  assert.ok(left > 0);

  await api.patch(path).set(auth(users.student)).expect(403);
  await api.patch(path).set(auth(users.otherTeacher)).expect(409);
  await api.patch('/api/workspace/packages/not-an-id/finish').set(teacherAuth).expect(400);
  await api.patch(path).set(teacherAuth).expect(204);

  const after = await rowOf();
  const finished = after.packages.find(item => item.id === created.body.id);
  assert.equal(finished.lessonsUsed, 5);
  assert.ok(finished.finishedAt);
  assert.equal(after.remaining, before.remaining - left);
  assert.equal(after.used, before.used + left);
  // Повторно закрыть нельзя.
  await api.patch(path).set(teacherAuth).expect(409);
});

test('teacher edits a package and deletes even a used one: it leaves history and balance, lessons stay held', async () => {
  const teacherAuth = auth(users.teacher);
  const registered = await api.post('/api/auth/register').send({ name: 'Bohdana', email: 'bohdana@example.test', password: 'Bohdana-password-123!' }).expect(201);
  const studentId = registered.body.user.id;
  const studentAuth = { Authorization: `Bearer ${registered.body.token}` };
  await api.post('/api/workspace/students').set(teacherAuth).send({ email: 'bohdana@example.test' }).expect(201);
  const balance = async () => (await api.get('/api/workspace').set(teacherAuth).expect(200)).body.balances.find(item => item.counterpart.id === studentId);
  const holdLesson = async days => {
    const lesson = await api.post('/api/workspace/lessons').set(teacherAuth).send({ studentId, startsAt: new Date(Date.now() + days * 86400000).toISOString(), durationMinutes: 60 }).expect(201);
    await api.patch(`/api/workspace/lessons/${lesson.body.id}/status`).set(teacherAuth).send({ status: 'completed' }).expect(204);
    return lesson.body.id;
  };

  const paid = (await api.post('/api/workspace/packages').set(teacherAuth).send({ studentId, lessonsTotal: 2, price: 28, currency: 'EUR', paid: true }).expect(201)).body.id;
  await holdLesson(3);
  await holdLesson(2);
  await holdLesson(1); // третий урок проведён без оплаты
  let current = await balance();
  assert.equal(current.used, 2);
  assert.equal(current.unpaidLessons, 1);

  // Правка: только учитель-владелец; уроков не меньше, чем проведено; неверные значения — 400.
  const path = `/api/workspace/packages/${paid}`;
  await api.patch(path).set(studentAuth).send({ lessonsTotal: 3 }).expect(403);
  await api.patch(path).set(auth(users.otherTeacher)).send({ lessonsTotal: 3 }).expect(404);
  await api.patch(path).set(teacherAuth).send({ lessonsTotal: 1 }).expect(409);
  await api.patch(path).set(teacherAuth).send({ lessonsTotal: 0 }).expect(400);
  await api.patch(path).set(teacherAuth).send({ lessonsTotal: 2, price: -1 }).expect(400);
  // Стало 3 урока и другая цена: неоплаченный урок закрывается этим абонементом.
  await api.patch(path).set(teacherAuth).send({ lessonsTotal: 3, price: 42, currency: 'EUR', note: 'исправлено' }).expect(204);
  current = await balance();
  const edited = current.packages.find(item => item.id === paid);
  assert.deepEqual([edited.lessonsTotal, edited.lessonsUsed, edited.price, edited.note], [3, 3, 42, 'исправлено']);
  assert.equal(current.unpaidLessons, 0);

  // Удаление использованного абонемента: исчезает у учителя и у ученика, уроки не становятся долгом.
  const notificationsBefore = (await api.get('/api/workspace').set(studentAuth).expect(200)).body.notifications.length;
  await api.delete(path).set(auth(users.otherTeacher)).expect(409);
  await api.delete(path).set(studentAuth).expect(403);
  await api.delete(path).set(teacherAuth).expect(204);
  current = await balance();
  assert.ok(!current.packages.some(item => item.id === paid));
  assert.deepEqual([current.used, current.remaining, current.unpaidLessons], [0, 0, 0]);
  const studentView = (await api.get('/api/workspace').set(studentAuth).expect(200)).body;
  assert.ok(!studentView.balances.some(item => item.packages.some(entry => entry.id === paid)));
  assert.equal(studentView.notifications.length, notificationsBefore);
  // Удалённый абонемент нельзя ни удалить повторно, ни изменить, ни отметить; новые уроки с него не списываются.
  await api.delete(path).set(teacherAuth).expect(409);
  await api.patch(path).set(teacherAuth).send({ lessonsTotal: 5 }).expect(404);
  await api.patch(`${path}/finish`).set(teacherAuth).expect(409);
  await holdLesson(0.5);
  assert.equal((await balance()).unpaidLessons, 1);

  // Неоплаченный абонемент тоже правится; после оплаты он закрывает урок без оплаты.
  const pending = (await api.post('/api/workspace/packages').set(teacherAuth).send({ studentId, lessonsTotal: 4, price: 60 }).expect(201)).body.id;
  await api.patch(`/api/workspace/packages/${pending}`).set(teacherAuth).send({ lessonsTotal: 2, price: 30, currency: 'USD' }).expect(204);
  current = await balance();
  assert.equal(current.awaitingPayment, 2);
  assert.equal(current.packages.find(item => item.id === pending).currency, 'USD');
  await api.patch(`/api/workspace/packages/${pending}/paid`).set(teacherAuth).expect(204);
  current = await balance();
  assert.deepEqual([current.used, current.remaining, current.unpaidLessons], [1, 1, 0]);
});

test('lessons: a missed lesson counts as held but is marked, a lesson is edited or deleted completely', async () => {
  const teacherAuth = auth(users.teacher);
  const registered = await api.post('/api/auth/register')
    .send({ name: 'Lena', email: 'lena@example.test', password: 'Lena-password-123!' }).expect(201);
  const lenaId = registered.body.user.id;
  const lenaAuth = { Authorization: `Bearer ${registered.body.token}` };
  await api.post('/api/workspace/students').set(teacherAuth).send({ email: 'lena@example.test' }).expect(201);
  const rowOf = async () => (await api.get('/api/workspace').set(teacherAuth).expect(200)).body.balances.find(item => item.counterpart.id === lenaId);
  const at = days => new Date(Date.now() + days * 86400000).toISOString();
  const lessonAt = async days => (await api.post('/api/workspace/lessons').set(teacherAuth)
    .send({ studentId: lenaId, startsAt: at(days), durationMinutes: 60 }).expect(201)).body.id;
  const lessonOf = async id => (await api.get(`/api/workspace/lessons?from=${at(-30)}&to=${at(30)}`).set(teacherAuth).expect(200)).body.lessons.find(item => item.id === id);
  const notices = async () => (await api.get('/api/workspace').set(lenaAuth).expect(200)).body.notifications;
  await api.post('/api/workspace/packages').set(teacherAuth).send({ studentId: lenaId, lessonsTotal: 4, price: 60, paid: true }).expect(201);

  // Не пришёл: урок списан с абонемента, как проведённый, но помечен; ученик получает своё уведомление.
  const missed = await lessonAt(1);
  await api.patch(`/api/workspace/lessons/${missed}/status`).set(teacherAuth).send({ status: 'completed', noShow: true }).expect(204);
  let lesson = await lessonOf(missed);
  assert.deepEqual([lesson.status, lesson.noShow, lesson.paidFromPackage], ['completed', true, true]);
  assert.deepEqual([(await rowOf()).used, (await rowOf()).remaining], [1, 3]);
  assert.ok((await notices()).some(item => item.type === 'lesson_missed'));
  // Отметку можно снять и поставить снова — баланс не меняется; только у проведённого урока.
  await api.patch(`/api/workspace/lessons/${missed}/no-show`).set(teacherAuth).send({ noShow: false }).expect(204);
  assert.equal((await lessonOf(missed)).noShow, false);
  await api.patch(`/api/workspace/lessons/${missed}/no-show`).set(teacherAuth).send({ noShow: true }).expect(204);
  await api.patch(`/api/workspace/lessons/${missed}/no-show`).set(auth(users.student)).send({ noShow: true }).expect(403);
  await api.patch(`/api/workspace/lessons/${missed}/no-show`).set(teacherAuth).send({ noShow: 'yes' }).expect(400);
  assert.equal((await rowOf()).used, 1);
  // «Урок не состоялся» снимает и отметку «не пришёл».
  await api.patch(`/api/workspace/lessons/${missed}/correction`).set(teacherAuth).send({ status: 'cancelled' }).expect(204);
  lesson = await lessonOf(missed);
  assert.deepEqual([lesson.status, lesson.noShow], ['cancelled', false]);
  assert.equal((await rowOf()).used, 0);
  const scheduledLater = await lessonAt(2);
  await api.patch(`/api/workspace/lessons/${scheduledLater}/no-show`).set(teacherAuth).send({ noShow: true }).expect(409);

  // Перенос: ученик получает «Урок перенесён»; в прошлое и на занятое время нельзя; чужой учитель — 404.
  const other = await lessonAt(3);
  const body = { studentId: lenaId, startsAt: at(4), durationMinutes: 45, zoomUrl: 'https://zoom.example.test/j/1', notes: 'Unit 3' };
  await api.patch(`/api/workspace/lessons/${scheduledLater}`).set(auth(users.otherTeacher)).send(body).expect(404);
  await api.patch(`/api/workspace/lessons/${scheduledLater}`).set(auth(users.student)).send(body).expect(403);
  await api.patch(`/api/workspace/lessons/${scheduledLater}`).set(teacherAuth).send({ ...body, startsAt: at(-1) }).expect(400);
  await api.patch(`/api/workspace/lessons/${scheduledLater}`).set(teacherAuth).send({ ...body, startsAt: at(3) }).expect(409);
  await api.patch(`/api/workspace/lessons/${scheduledLater}`).set(teacherAuth).send({ ...body, studentId: '64b000000000000000000001' }).expect(403);
  await api.patch(`/api/workspace/lessons/${scheduledLater}`).set(teacherAuth).send(body).expect(204);
  lesson = await lessonOf(scheduledLater);
  assert.deepEqual([lesson.startsAt, lesson.durationMinutes, lesson.zoomUrl, lesson.notes], [body.startsAt, 45, body.zoomUrl, 'Unit 3']);
  const moved = (await notices()).find(item => item.type === 'lesson_updated');
  assert.ok(moved && /rescheduled/i.test(moved.title));
  // Только заметка — без уведомления; сдвиг на 15 минут вперёд в пределах себя не считается пересечением.
  const before = (await notices()).length;
  await api.patch(`/api/workspace/lessons/${scheduledLater}`).set(teacherAuth).send({ ...body, notes: 'Unit 4' }).expect(204);
  assert.equal((await notices()).length, before);
  await api.patch(`/api/workspace/lessons/${scheduledLater}`).set(teacherAuth).send({ ...body, startsAt: new Date(Date.parse(body.startsAt) + 15 * 60000).toISOString() }).expect(204);

  // Удаление: запланированный урок исчезает вместе с уведомлениями; проведённый возвращается на абонемент.
  await api.delete(`/api/workspace/lessons/${other}`).set(auth(users.otherTeacher)).expect(404);
  await api.delete(`/api/workspace/lessons/${other}`).set(auth(users.student)).expect(403);
  await api.delete(`/api/workspace/lessons/${other}`).set(teacherAuth).expect(204);
  assert.equal(await lessonOf(other), undefined);
  const { Notification } = await import('../src/models/Notification.js');
  assert.equal(await Notification.countDocuments({ lesson: other }), 0);
  const held = await lessonAt(5);
  await api.patch(`/api/workspace/lessons/${held}/status`).set(teacherAuth).send({ status: 'completed' }).expect(204);
  assert.equal((await rowOf()).used, 1);
  await api.delete(`/api/workspace/lessons/${held}`).set(teacherAuth).expect(204);
  assert.deepEqual([(await rowOf()).used, (await rowOf()).remaining], [0, 4]);
  await api.delete(`/api/workspace/lessons/${held}`).set(teacherAuth).expect(404);
});

test('teacher edits a sent assignment: text, due date, links and file; the answer stays', async () => {
  const teacherAuth = auth(users.teacher);
  const { Homework } = await import('../src/models/Homework.js');
  const created = (await api.post('/api/workspace/homework').set(teacherAuth)
    .field('studentId', users.student.id).field('title', 'Unit 2').field('instructions', 'Do page 10.').field('workType', 'classwork')
    .attach('attachment', Buffer.from('old sheet'), 'sheet-old.txt').expect(201)).body.id;
  const oldName = (await Homework.findById(created).lean()).attachment.storageName;
  const path = `/api/workspace/homework/${created}`;
  const updates = async () => (await api.get('/api/workspace').set(auth(users.student)).expect(200)).body.notifications.filter(item => item.type === 'homework_updated' && item.homeworkId === created);

  // Только учитель-владелец; название и текст обязательны; ссылки проверяются.
  await api.patch(path).set(auth(users.student)).field('title', 'X').field('instructions', 'Y').expect(403);
  await api.patch(path).set(auth(users.otherTeacher)).field('title', 'X').field('instructions', 'Y').expect(404);
  await api.patch(path).set(teacherAuth).field('title', '').field('instructions', 'Y').expect(400);
  await api.patch(path).set(teacherAuth).field('title', 'X').field('instructions', 'Y').field('resourceUrl', 'not a link').expect(400);

  // Правка текста, срока и ссылки + новый файл; старый файл удаляется, ученик получает уведомление.
  const dueAt = new Date(Date.now() + 3 * 86400000).toISOString();
  await api.patch(path).set(teacherAuth).field('title', 'Unit 2 — corrected').field('instructions', 'Do pages 10–11.')
    .field('dueAt', dueAt).field('resourceUrl', 'https://example.test/unit2')
    .attach('attachment', Buffer.from('new sheet'), 'sheet-new.txt').expect(204);
  let item = (await api.get('/api/workspace').set(auth(users.student)).expect(200)).body.homework.find(entry => entry.id === created);
  assert.deepEqual([item.title, item.instructions, item.dueAt, item.resourceUrl, item.attachment.name, item.workType],
    ['Unit 2 — corrected', 'Do pages 10–11.', dueAt, 'https://example.test/unit2', 'sheet-new.txt', 'classwork']);
  assert.equal((await api.get(`${path}/attachments/${item.attachment.id}`).set(auth(users.student)).expect(200)).text, 'new sheet');
  const { access } = await import('node:fs/promises');
  await assert.rejects(access(join(homeworkUploadDir, oldName)));
  assert.equal((await updates()).length, 1);
  // Заголовок — по языку ученика и с учётом того, что это классная работа.
  assert.match((await updates())[0].title, /classwork|Klassenarbeit|clase|Классная/i);

  // Без файла: файл остаётся, срок можно убрать.
  await api.patch(path).set(teacherAuth).field('title', 'Unit 2').field('instructions', 'Do pages 10–11.').field('dueAt', '').expect(204);
  item = (await api.get('/api/workspace').set(auth(users.student)).expect(200)).body.homework.find(entry => entry.id === created);
  assert.deepEqual([item.dueAt, item.attachment.name, item.resourceUrl], [null, 'sheet-new.txt', null]);
  // Повторная правка заменяет уведомление «изменено», а не копит их.
  assert.equal((await updates()).length, 1);

  // Ответ и проверка сохраняются; после проверки правка идёт без уведомления.
  await api.post(`${path}/submit`).set(auth(users.student)).field('answer', 'Done').expect(204);
  await api.post(`${path}/review`).set(teacherAuth).send({ grade: 'good', feedback: 'Nice' }).expect(204);
  const before = (await updates()).length;
  await api.patch(path).set(teacherAuth).field('title', 'Unit 2 (final)').field('instructions', 'Do pages 10–11.').expect(204);
  item = (await api.get('/api/workspace').set(auth(users.student)).expect(200)).body.homework.find(entry => entry.id === created);
  assert.deepEqual([item.title, item.status, item.submission.answer, item.submission.feedback], ['Unit 2 (final)', 'reviewed', 'Done', 'Nice']);
  assert.equal((await updates()).length, before);
});

test('a wrongly marked lesson is corrected: it goes back to its package, and a cancelled one can be marked held', async () => {
  const teacherAuth = auth(users.teacher);
  const registered = await api.post('/api/auth/register')
    .send({ name: 'Vlad', email: 'vlad@example.test', password: 'Vlad-password-123!' }).expect(201);
  const vlad = { id: registered.body.user.id };
  await api.post('/api/workspace/students').set(teacherAuth).send({ email: 'vlad@example.test' }).expect(201);
  const rowOf = async () => (await api.get('/api/workspace').set(teacherAuth).expect(200)).body
    .balances.find(item => item.counterpart.id === vlad.id);
  const lessonAt = async days => (await api.post('/api/workspace/lessons').set(teacherAuth)
    .send({ studentId: vlad.id, startsAt: new Date(Date.now() + days * 86400000).toISOString(), durationMinutes: 45 }).expect(201)).body.id;
  const mark = (id, status) => api.patch(`/api/workspace/lessons/${id}/status`).set(teacherAuth).send({ status }).expect(204);
  const correct = (id, status, user = users.teacher) => api.patch(`/api/workspace/lessons/${id}/correction`).set(auth(user)).send({ status });

  const pack = await api.post('/api/workspace/packages').set(teacherAuth).send({ studentId: vlad.id, lessonsTotal: 2, price: 28 }).expect(201);
  await api.patch(`/api/workspace/packages/${pack.body.id}/paid`).set(teacherAuth).expect(204);
  const first = await lessonAt(10); const second = await lessonAt(11); const extra = await lessonAt(12);
  await mark(first, 'completed'); await mark(second, 'completed');
  // Третий урок отмечен по ошибке: абонемент уже исчерпан, урок записан как проведённый без оплаты.
  await mark(extra, 'completed');
  let row = await rowOf();
  assert.equal(row.used + row.unpaidLessons, 3);
  assert.equal(row.unpaidLessons, 1);

  await correct(extra, 'cancelled', users.student).expect(403);
  await correct(extra, 'cancelled', users.otherTeacher).expect(409);
  await correct(extra, 'scheduled').expect(400);
  await correct(extra, 'cancelled').expect(204);
  await correct(extra, 'cancelled').expect(409);
  row = await rowOf();
  assert.equal(row.used + row.unpaidLessons, 2);
  assert.equal(row.unpaidLessons, 0);
  assert.equal(row.packages[0].lessonsUsed, 2);

  // Урок из абонемента возвращается на абонемент, даже если тот закрывали кнопкой «Закончен».
  await correct(second, 'cancelled').expect(204);
  row = await rowOf();
  assert.equal(row.remaining, 1);
  assert.equal(row.packages[0].lessonsUsed, 1);
  await api.patch(`/api/workspace/packages/${pack.body.id}/finish`).set(teacherAuth).expect(204);
  await correct(first, 'cancelled').expect(204);
  row = await rowOf();
  assert.equal(row.packages[0].lessonsUsed, 1);
  assert.equal(row.packages[0].finishedAt, null);

  // Обратная ошибка: отменённый урок отмечают проведённым, он снова списывается.
  await correct(first, 'completed').expect(204);
  row = await rowOf();
  assert.equal(row.remaining, 0);
  assert.equal(row.packages[0].lessonsUsed, 2);
  // Запланированный урок так исправлять нельзя: для него обычная отметка.
  const planned = await lessonAt(13);
  await correct(planned, 'cancelled').expect(409);
});

test('student level: teacher sets it without losing history, moves to the next level and lessons count again', async () => {
  const teacherAuth = auth(users.teacher);
  const registered = await api.post('/api/auth/register')
    .send({ name: 'Vlad', email: 'vlad-level@example.test', password: 'Vlad-password-123!' }).expect(201);
  const vladId = registered.body.user.id;
  const vladAuth = { Authorization: `Bearer ${registered.body.token}` };
  await api.post('/api/workspace/students').set(teacherAuth).send({ email: 'vlad-level@example.test' }).expect(201);
  const at = days => new Date(Date.now() + days * 86400000).toISOString();
  const holdLesson = async days => {
    const id = (await api.post('/api/workspace/lessons').set(teacherAuth)
      .send({ studentId: vladId, startsAt: at(days), durationMinutes: 60 }).expect(201)).body.id;
    await api.patch(`/api/workspace/lessons/${id}/status`).set(teacherAuth).send({ status: 'completed' }).expect(204);
  };
  const studentPath = async () => (await api.get('/api/workspace').set(vladAuth).expect(200)).body.path;
  const teacherPath = async () => (await api.get('/api/workspace').set(teacherAuth).expect(200)).body.studentLevels[vladId];

  // Без уровня ученик видит просто пройденные уроки.
  assert.deepEqual(await studentPath(), { level: null, nextLevel: null, lessonsDone: 0, lessonsPlanned: null, language: null });
  await holdLesson(1);
  await holdLesson(2);
  assert.deepEqual(await studentPath(), { level: null, nextLevel: null, lessonsDone: 2, lessonsPlanned: null, language: null });

  // Учитель выбирает курс, как на сайте: уже пройденные уроки остаются, цель — уроки курса.
  const set = await api.patch(`/api/workspace/students/${vladId}/level`).set(teacherAuth).send({ level: 'B1' }).expect(200);
  assert.deepEqual(set.body, { level: 'B1', nextLevel: 'B2', lessonsDone: 2, lessonsPlanned: 46, language: null });
  assert.deepEqual(await studentPath(), { level: 'B1', nextLevel: 'B2', lessonsDone: 2, lessonsPlanned: 46, language: null });
  assert.deepEqual(await teacherPath(), { level: 'B1', nextLevel: 'B2', lessonsDone: 2, lessonsPlanned: 46, language: null });
  // Пришёл сразу на вторую половину курса: цель — уроки этой части, дальше — следующий курс.
  await api.patch(`/api/workspace/students/${vladId}/level`).set(teacherAuth).send({ level: 'B1.2' }).expect(200);
  assert.deepEqual(await studentPath(), { level: 'B1.2', nextLevel: 'B2', lessonsDone: 2, lessonsPlanned: 23, language: null });
  // Первая часть: дальше — вторая.
  await api.patch(`/api/workspace/students/${vladId}/level`).set(teacherAuth).send({ level: 'A1.1' }).expect(200);
  assert.deepEqual(await studentPath(), { level: 'A1.1', nextLevel: 'A1.2', lessonsDone: 2, lessonsPlanned: 16, language: null });

  // Переход на следующий уровень: счёт начинается заново и растёт с новыми уроками.
  await api.patch(`/api/workspace/students/${vladId}/level`).set(teacherAuth).send({ advance: true }).expect(200);
  assert.deepEqual(await studentPath(), { level: 'A1.2', nextLevel: 'A2', lessonsDone: 0, lessonsPlanned: 16, language: null });
  await holdLesson(3);
  assert.deepEqual(await studentPath(), { level: 'A1.2', nextLevel: 'A2', lessonsDone: 1, lessonsPlanned: 16, language: null });
  await api.patch(`/api/workspace/students/${vladId}/level`).set(teacherAuth).send({ advance: true }).expect(200);
  assert.deepEqual(await studentPath(), { level: 'A2', nextLevel: 'B1', lessonsDone: 0, lessonsPlanned: 32, language: null });

  // После C1 и C1.2 уровня нет; неизвестный уровень, чужой ученик и ученик сам — отказ.
  await api.patch(`/api/workspace/students/${vladId}/level`).set(teacherAuth).send({ level: 'C1' }).expect(200);
  assert.equal((await studentPath()).nextLevel, null);
  assert.equal((await studentPath()).lessonsPlanned, 74);
  await api.patch(`/api/workspace/students/${vladId}/level`).set(teacherAuth).send({ advance: true }).expect(409);
  await api.patch(`/api/workspace/students/${vladId}/level`).set(teacherAuth).send({ level: 'C1.2' }).expect(200);
  assert.equal((await studentPath()).nextLevel, null);
  // A0, выбранный раньше, читается как курс A1.
  const { StudentProfile } = await import('../src/models/StudentProfile.js');
  await StudentProfile.updateOne({ student: vladId }, { $set: { level: 'A0' } });
  assert.equal((await studentPath()).level, 'A1');
  assert.equal((await studentPath()).lessonsPlanned, 32);
  await api.patch(`/api/workspace/students/${vladId}/level`).set(teacherAuth).send({ level: 'A0' }).expect(400);
  await api.patch(`/api/workspace/students/${vladId}/level`).set(teacherAuth).send({ level: 'Z9' }).expect(400);
  await api.patch(`/api/workspace/students/${vladId}/level`).set(auth(users.otherTeacher)).send({ level: 'A1' }).expect(404);
  await api.patch(`/api/workspace/students/${vladId}/level`).set(vladAuth).send({ level: 'A1' }).expect(403);

  // Язык: выбирает учитель, уровень при этом не меняется; неизвестный язык — отказ.
  await api.patch(`/api/workspace/students/${vladId}/level`).set(teacherAuth).send({ level: 'B1' }).expect(200);
  const withLanguage = await api.patch(`/api/workspace/students/${vladId}/level`).set(teacherAuth).send({ language: 'german' }).expect(200);
  assert.equal(withLanguage.body.language, 'german');
  assert.equal(withLanguage.body.level, 'B1');
  assert.equal((await teacherPath()).language, 'german');
  await api.patch(`/api/workspace/students/${vladId}/level`).set(teacherAuth).send({ language: 'latin' }).expect(400);
  await api.patch(`/api/workspace/students/${vladId}/level`).set(teacherAuth).send({}).expect(400);
  await api.patch(`/api/workspace/students/${vladId}/level`).set(teacherAuth).send({ language: null }).expect(200);
  // Пока учитель язык не выбрал, он берётся из курса, на который ученик записался на сайте.
  await api.post('/api/workspace/purchases').set(vladAuth).send({ language: 'spanish', track: 'a1' }).expect(201);
  assert.equal((await studentPath()).language, 'spanish');

  // Уроки, закрытые кнопкой «Завершить абонемент» без отметки в календаре, тоже пройдены: «Мой путь» = «Проведено».
  // Сброс уровня возвращает счёт ко всей истории: 3 проведённых, ещё не оплаченных урока.
  await api.patch(`/api/workspace/students/${vladId}/level`).set(teacherAuth).send({ level: null }).expect(200);
  await api.patch(`/api/workspace/students/${vladId}/level`).set(teacherAuth).send({ level: 'B1' }).expect(200);
  assert.equal((await studentPath()).lessonsDone, 3);
  // Абонемент на 5 уроков забирает эти 3 урока, «Завершить» списывает ещё 2 без отметки в календаре.
  const created = await api.post('/api/workspace/packages').set(teacherAuth)
    .send({ studentId: vladId, lessonsTotal: 5, price: 100, currency: 'EUR', paid: true }).expect(201);
  await api.patch(`/api/workspace/packages/${created.body.id}/finish`).set(teacherAuth).expect(204);
  const workspace = (await api.get('/api/workspace').set(vladAuth).expect(200)).body;
  const used = workspace.balances.reduce((sum, item) => sum + item.used, 0);
  assert.equal(workspace.path.lessonsDone, 5);
  assert.equal(workspace.path.lessonsDone, used + workspace.balances.reduce((sum, item) => sum + item.unpaidLessons, 0));
});
