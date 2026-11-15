import { unlink } from 'node:fs/promises';
import * as workspace from '../services/workspace.service.js';
import * as attachmentLinks from '../services/attachment-link.service.js';
import * as lessonPackages from '../services/lesson-package.service.js';
import { bookTrialForStudent } from '../services/trial.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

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
  const id = await lessonPackages.purchasePackage(req.user, req.body || {});
  res.status(201).json({ id });
});
export const bookTrial = asyncHandler(async (req, res) => {
  const id = await bookTrialForStudent(req.user, req.body || {});
  res.status(201).json({ id });
});
export const markPackagePaid = asyncHandler(async (req, res) => {
  await lessonPackages.markPackagePaid(req.user, req.params.id);
  res.status(204).send();
});
export const deletePackage = asyncHandler(async (req, res) => {
  await lessonPackages.deletePackage(req.user, req.params.id);
  res.status(204).send();
});
export const updateLessonStatus = asyncHandler(async (req, res) => {
  await workspace.updateLessonStatus(req.user, req.params.id, req.body?.status);
  res.status(204).send();
});
export const assignHomework = asyncHandler(async (req, res) => {
  try {
    const id = await workspace.assignHomework(req.user, req.body || {}, req.file);
    res.status(201).json({ id });
  } catch (error) {
    // Если сохранение задания сорвалось, загруженный файл не остаётся сиротой на диске.
    if (req.file?.path) await unlink(req.file.path).catch(() => {});
    throw error;
  }
});
export const downloadHomeworkAttachment = asyncHandler(async (req, res) => {
  const file = await workspace.getHomeworkAttachment(req.user, req.params.id, req.params.attachmentId);
  // Браузер получает исходное имя, но внутреннее имя файла сервер не раскрывает.
  res.type(file.mimeType).download(file.path, file.name);
});
export const createAttachmentLink = asyncHandler(async (req, res) => {
  const purpose = req.body?.purpose === 'stream' ? 'stream' : 'download';
  res.json({ url: await attachmentLinks.createAttachmentLink(req.user, req.params.id, req.params.attachmentId, purpose) });
});
export const downloadByLink = asyncHandler(async (req, res) => {
  const file = await attachmentLinks.resolveAttachmentLink(req.params.token);
  const mediaType = file.purpose === 'stream' ? attachmentLinks.playableType(file) : null;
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
  res.sendFile(file.path);
});
export const submitHomework = asyncHandler(async (req, res) => {
  await workspace.submitHomework(req.user, req.params.id, req.body?.answer);
  res.status(204).send();
});
export const reviewHomework = asyncHandler(async (req, res) => {
  await workspace.reviewHomework(req.user, req.params.id, req.body || {});
  res.status(204).send();
});
export const readNotification = asyncHandler(async (req, res) => {
  await workspace.readNotification(req.user, req.params.id);
  res.status(204).send();
});
