import * as workspace from '../services/workspace.service.js';
import * as attachmentLinks from '../services/attachment-link.service.js';
import * as lessonPackages from '../services/lesson-package.service.js';
import { bookTrialForStudent } from '../services/trial.service.js';
import { enrollStudent } from '../services/course-enrollment.service.js';
import * as materials from '../services/materials.service.js';
import { discardUpload, persistUpload } from '../services/file-storage.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { env } from '../config/env.js';

export const getWorkspace = asyncHandler(async (req, res) => res.json(await workspace.getWorkspace(req.user)));
export const linkStudent = asyncHandler(async (req, res) => {
  const student = await workspace.linkStudent(req.user, req.body?.email);
  res.status(201).json({ student });
});
export const createLesson = asyncHandler(async (req, res) => {
  const id = await workspace.createLesson(req.user, req.body || {});
  res.status(201).json({ id });
});
export const getLessons = asyncHandler(async (req, res) => {
  res.json({ lessons: await workspace.getLessonsInRange(req.user, req.query.from, req.query.to) });
});
export const createPackage = asyncHandler(async (req, res) => {
  const id = await lessonPackages.createPackage(req.user, req.body || {});
  res.status(201).json({ id });
});
export const purchasePackage = asyncHandler(async (req, res) => {
  const id = await enrollStudent(req.user, req.body || {});
  res.status(201).json({ id });
});
export const bookTrial = asyncHandler(async (req, res) => {
  const id = await bookTrialForStudent(req.user, req.body || {});
  res.status(201).json({ id });
});
export const createGroup = asyncHandler(async (req, res) => {
  res.status(201).json({ id: await workspace.createGroup(req.user, req.body || {}) });
});
export const updateGroup = asyncHandler(async (req, res) => {
  await workspace.updateGroup(req.user, req.params.id, req.body || {});
  res.status(204).send();
});
export const acceptStudentRequest = asyncHandler(async (req, res) => {
  res.status(201).json({ student: await workspace.acceptStudentRequest(req.user, req.params.id) });
});
export const declineStudentRequest = asyncHandler(async (req, res) => {
  await workspace.declineStudentRequest(req.user, req.params.id);
  res.status(204).send();
});
export const setStudentLevel = asyncHandler(async (req, res) => {
  res.json(await workspace.setStudentLevel(req.user, req.params.id, req.body));
});
export const unlinkStudent = asyncHandler(async (req, res) => {
  await workspace.unlinkStudent(req.user, req.params.id);
  res.status(204).send();
});
export const deleteGroup = asyncHandler(async (req, res) => {
  await workspace.deleteGroup(req.user, req.params.id);
  res.status(204).send();
});
export const shareMaterial = asyncHandler(async (req, res) => {
  try {
    await persistUpload(req.file);
    res.status(201).json(await materials.shareMaterial(req.user, req.body || {}, req.file));
  } catch (error) {
    // Если материал не сохранился, загруженный файл не остаётся сиротой ни на диске, ни в хранилище.
    await discardUpload(req.file);
    throw error;
  }
});
export const updateMaterial = asyncHandler(async (req, res) => {
  try {
    await persistUpload(req.file);
    await materials.updateMaterial(req.user, req.params.id, req.body || {}, req.file);
    res.status(204).send();
  } catch (error) {
    await discardUpload(req.file);
    throw error;
  }
});
export const deleteMaterial = asyncHandler(async (req, res) => {
  await materials.deleteMaterial(req.user, req.params.id);
  res.status(204).send();
});
export const downloadMaterialAttachment = asyncHandler(async (req, res) => {
  const file = await materials.getMaterialAttachment(req.user, req.params.id, req.params.attachmentId);
  res.type(file.mimeType).download(file.path, file.name);
});
export const createMaterialLink = asyncHandler(async (req, res) => {
  res.json({ url: await attachmentLinks.createAttachmentLink(req.user, req.params.id, req.params.attachmentId, linkPurpose(req), 'material') });
});
export const markPackagePaid = asyncHandler(async (req, res) => {
  await lessonPackages.markPackagePaid(req.user, req.params.id);
  res.status(204).send();
});
export const finishPackage = asyncHandler(async (req, res) => {
  await lessonPackages.finishPackage(req.user, req.params.id);
  res.status(204).send();
});
export const updatePackage = asyncHandler(async (req, res) => {
  await lessonPackages.updatePackage(req.user, req.params.id, req.body || {});
  res.status(204).send();
});
export const deletePackage = asyncHandler(async (req, res) => {
  await lessonPackages.deletePackage(req.user, req.params.id);
  res.status(204).send();
});
export const updateLessonStatus = asyncHandler(async (req, res) => {
  await workspace.updateLessonStatus(req.user, req.params.id, req.body?.status, req.body?.noShow);
  res.status(204).send();
});
export const setLessonNoShow = asyncHandler(async (req, res) => {
  await workspace.setLessonNoShow(req.user, req.params.id, req.body?.noShow);
  res.status(204).send();
});
export const updateLesson = asyncHandler(async (req, res) => {
  await workspace.updateLesson(req.user, req.params.id, req.body || {});
  res.status(204).send();
});
export const deleteLesson = asyncHandler(async (req, res) => {
  await workspace.deleteLesson(req.user, req.params.id);
  res.status(204).send();
});
export const correctLessonStatus = asyncHandler(async (req, res) => {
  await workspace.correctLessonStatus(req.user, req.params.id, req.body?.status);
  res.status(204).send();
});
export const assignHomework = asyncHandler(async (req, res) => {
  try {
    // Для группы приходит id первого задания и число отправленных заданий.
    await persistUpload(req.file);
    res.status(201).json(await workspace.assignHomework(req.user, req.body || {}, req.file));
  } catch (error) {
    // Если сохранение задания сорвалось, загруженный файл не остаётся сиротой ни на диске, ни в хранилище.
    await discardUpload(req.file);
    throw error;
  }
});
export const updateHomework = asyncHandler(async (req, res) => {
  try {
    await persistUpload(req.file);
    await workspace.updateHomework(req.user, req.params.id, req.body || {}, req.file);
    res.status(204).send();
  } catch (error) {
    await discardUpload(req.file);
    throw error;
  }
});
export const downloadHomeworkAttachment = asyncHandler(async (req, res) => {
  const file = await workspace.getHomeworkAttachment(req.user, req.params.id, req.params.attachmentId);
  // Браузер получает исходное имя, но внутреннее имя файла сервер не раскрывает.
  res.type(file.mimeType).download(file.path, file.name);
});
export const createAttachmentLink = asyncHandler(async (req, res) => {
  res.json({ url: await attachmentLinks.createAttachmentLink(req.user, req.params.id, req.params.attachmentId, linkPurpose(req)) });
});
// Неизвестная цель ссылки — обычное скачивание, как и раньше.
const linkPurpose = req => (attachmentLinks.LINK_PURPOSES.includes(req.body?.purpose) ? req.body.purpose : 'download');
export const downloadByLink = asyncHandler(async (req, res) => {
  const file = await attachmentLinks.resolveAttachmentLink(req.params.token);
  const mediaType = file.purpose === 'stream' ? attachmentLinks.playableType(file)
    : file.purpose === 'open' ? attachmentLinks.viewableType(file) : null;
  if (!mediaType) {
    // Всё, что не видео и не аудио, только сохраняется: браузер не исполняет содержимое.
    return res.type('application/octet-stream').download(file.path, file.name);
  }
  // Плеер сайта живёт на другом origin, поэтому ресурс явно разрешён для встраивания.
  // Range-запросы sendFile обрабатывает сам — это и даёт перемотку без загрузки всего файла.
  res.set({
    'Content-Type': mediaType,
    'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(file.name)}`,
    'Cross-Origin-Resource-Policy': 'cross-origin',
    'Cache-Control': 'private, max-age=3600',
  });
  // Встроенный просмотрщик PDF в Chrome не работает под CSP по умолчанию; PDF — не HTML,
  // а nosniff не даёт браузеру принять его за страницу.
  // Просмотр файла поверх окна задания встраивает PDF в страницу сайта: встраивать его можно
  // только на адресах сайта (CLIENT_URL), на чужих страницах браузер его не покажет.
  if (mediaType === 'application/pdf') {
    res.removeHeader('X-Frame-Options');
    res.set('Content-Security-Policy', `frame-ancestors ${env.clientOrigins.join(' ')}`);
  }
  res.sendFile(file.path);
});
export const submitHomework = asyncHandler(async (req, res) => {
  try {
    await persistUpload(req.file);
    await workspace.submitHomework(req.user, req.params.id, req.body?.answer, req.file);
    res.status(204).send();
  } catch (error) {
    // Ответ не принят (уже сдан, пустой) — загруженный файл не остаётся ни на диске, ни в хранилище.
    await discardUpload(req.file);
    throw error;
  }
});
export const reviewHomework = asyncHandler(async (req, res) => {
  await workspace.reviewHomework(req.user, req.params.id, req.body || {});
  res.status(204).send();
});
export const readAllNotifications = asyncHandler(async (req, res) => {
  await workspace.readAllNotifications(req.user);
  res.status(204).send();
});
export const dismissNotification = asyncHandler(async (req, res) => {
  await workspace.dismissNotification(req.user, req.params.id);
  res.status(204).send();
});
export const dismissAllNotifications = asyncHandler(async (req, res) => {
  await workspace.dismissAllNotifications(req.user);
  res.status(204).send();
});
export const readNotification = asyncHandler(async (req, res) => {
  await workspace.readNotification(req.user, req.params.id);
  res.status(204).send();
});

