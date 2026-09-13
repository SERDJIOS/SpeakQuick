import { unlink } from 'node:fs/promises';
import * as workspace from '../services/workspace.service.js';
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
