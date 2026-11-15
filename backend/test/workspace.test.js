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

  // Использованный абонемент удалить нельзя, пустой неоплаченный — можно.
  await api.delete(`/api/workspace/packages/${created.body.id}`).set(auth(users.teacher)).expect(409);
  const spare = await api.post('/api/workspace/packages').set(auth(users.teacher)).send({ ...pack, lessonsTotal: 5 }).expect(201);
  await api.delete(`/api/workspace/packages/${spare.body.id}`).set(auth(users.otherTeacher)).expect(409);
  await api.delete(`/api/workspace/packages/${spare.body.id}`).set(auth(users.teacher)).expect(204);

  const unrelated = await balanceOf(users.otherStudent);
  assert.equal(unrelated.balances.length, 0);
  assert.equal(unrelated.lessonsRemaining, 0);
});

test('course purchases: server prices, pending order is linked to the default teacher and visible to both', async () => {
  const catalog = await api.get('/api/catalog').expect(200);
  const b1 = catalog.body.courses.find(course => course.language === 'german' && course.level === 'B1');
  assert.deepEqual(b1.plans.map(plan => plan.lessons), [10, 20, 30]);
  assert.equal(catalog.body.courses.find(course => course.level === 'A1').plans[0].price, 300);

  // Новый ученик без преподавателя: покупка сама связывает его с учителем по умолчанию.
  const buyer = (await api.post('/api/auth/register').send({ name: 'Course buyer', email: 'buyer@example.test', password: 'Buyer-password-123!' }).expect(201)).body;
  const buyerAuth = { Authorization: `Bearer ${buyer.token}` };
  await api.post('/api/workspace/purchases').send({ language: 'german', level: 'B1', lessons: 10 }).expect(401);
  await api.post('/api/workspace/purchases').set(auth(users.teacher)).send({ language: 'german', level: 'B1', lessons: 10 }).expect(403);
  await api.post('/api/workspace/purchases').set(buyerAuth).send({ language: 'german', level: 'B1', lessons: 15 }).expect(400);
  await api.post('/api/workspace/purchases').set(buyerAuth).send({ language: 'latin', level: 'B1', lessons: 10 }).expect(400);

  // Цена из запроса игнорируется — её задаёт каталог.
  await api.post('/api/workspace/purchases').set(buyerAuth).send({ language: 'german', level: 'B1', lessons: 20, price: 1 }).expect(201);
  const own = (await api.get('/api/workspace').set(buyerAuth).expect(200)).body;
  assert.equal(own.contacts[0].id, users.teacher.id);
  assert.equal(own.lessonsRemaining, 0);
  const order = own.balances[0].packages[0];
  assert.equal(order.status, 'pending');
  assert.equal(order.source, 'purchase');
  assert.deepEqual(order.course, { language: 'german', level: 'B1' });
  assert.equal(order.price, b1.plans[1].price);
  assert.equal(order.lessonsTotal, 20);

  const teacher = (await api.get('/api/workspace').set(auth(users.teacher)).expect(200)).body;
  const row = teacher.balances.find(item => item.counterpart.id === buyer.user.id);
  assert.equal(row.awaitingPayment, 20);
  const otherTeacher = (await api.get('/api/workspace').set(auth(users.otherTeacher)).expect(200)).body;
  assert.ok(!otherTeacher.balances.some(item => item.counterpart.id === buyer.user.id));

  // После оплаты учитель отмечает заказ, и уроки появляются на балансе ученика.
  await api.patch(`/api/workspace/packages/${order.id}/paid`).set(auth(users.teacher)).expect(204);
  assert.equal((await api.get('/api/workspace').set(buyerAuth).expect(200)).body.lessonsRemaining, 20);

  // Не больше трёх неоплаченных заказов подряд.
  for (let index = 0; index < 3; index++) {
    await api.post('/api/workspace/purchases').set(buyerAuth).send({ language: 'english', level: 'A1', lessons: 10 }).expect(201);
  }
  await api.post('/api/workspace/purchases').set(buyerAuth).send({ language: 'english', level: 'A1', lessons: 10 }).expect(409);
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
  assert.equal(lesson.price, 11);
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
