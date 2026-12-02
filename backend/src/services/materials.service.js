import mongoose from 'mongoose';
import { join } from 'node:path';
import { HOMEWORK_UPLOAD_DIR } from '../config/uploads.js';
import { Homework } from '../models/Homework.js';
import { Material } from '../models/Material.js';
import { Notification } from '../models/Notification.js';
import { removeStoredFile } from './file-storage.service.js';
import { queueNotification } from './notification.service.js';
import { ApiError } from '../utils/ApiError.js';
import { optionalHttpUrl, requireObjectId, requireText } from '../utils/validation.js';
import { publishWorkspaceUpdate } from './realtime.service.js';
import { resolveRecipients } from './workspace.service.js';

const isTeacher = user => ['teacher', 'admin'].includes(user.role);

// Учитель отправляет материал ученику (studentId) или группе (groupId). Нужен хотя бы файл, ссылка или запись.
export async function shareMaterial(teacher, values, file) {
  const title = requireText(values.title, 'Title', 160);
  const note = values.note == null || values.note === '' ? null : requireText(values.note, 'Comment', 2000);
  const resourceUrl = optionalHttpUrl(values.resourceUrl, 'Material link');
  const zoomUrl = optionalHttpUrl(values.zoomUrl, 'Zoom recording');
  if (!file && !resourceUrl && !zoomUrl) throw new ApiError(400, 'Attach a file, a link or a lesson recording.');
  const { ids, groupName } = await resolveRecipients(teacher, values, true);
  const attachment = file ? { storageName: file.filename, originalName: file.originalname, mimeType: file.mimetype, size: file.size } : undefined;
  const created = await mongoose.connection.transaction(async session => {
    const items = [];
    for (const studentId of ids) {
      const [material] = await Material.create([{
        teacher: teacher.id, student: studentId, title, note, resourceUrl, zoomUrl, attachment, groupName,
      }], { session });
      await queueNotification({
        recipient: studentId, type: 'material_shared', refs: { material: material._id }, session,
        values: { teacher: teacher.name, title },
      });
      items.push(material);
    }
    return items;
  });
  publishWorkspaceUpdate([teacher.id, ...ids]);
  return { id: created[0].id, count: created.length };
}

// Учитель убирает отправленный материал; у ученика он тоже исчезает.
export async function deleteMaterial(teacher, materialId) {
  requireObjectId(materialId);
  const removed = await Material.findOneAndDelete({ _id: materialId, teacher: teacher.id });
  if (!removed) throw new ApiError(404, 'Material not found.');
  await Notification.deleteMany({ material: removed._id });
  // Файл группы общий для всех копий: удаляем его из хранилища, только когда на него больше никто не ссылается.
  const storageName = removed.attachment?.storageName;
  if (storageName) {
    const stillUsed = await Material.exists({ 'attachment.storageName': storageName })
      || await Homework.exists({ 'attachment.storageName': storageName });
    if (!stillUsed) await removeStoredFile(storageName);
  }
  publishWorkspaceUpdate([teacher.id, removed.student.toString()]);
}

export async function getMaterialAttachment(user, materialId, attachmentId) {
  requireObjectId(materialId);
  requireObjectId(attachmentId);
  const material = await Material.findOne({ _id: materialId, [isTeacher(user) ? 'teacher' : 'student']: user.id }).lean();
  const attachment = material?.attachment;
  if (!attachment || attachment._id.toString() !== attachmentId) throw new ApiError(404, 'Attachment not found.');
  // Имя на диске создаёт сервер, поэтому итоговый путь не может выйти за пределы upload-папки.
  return { storageName: attachment.storageName, path: join(HOMEWORK_UPLOAD_DIR, attachment.storageName), name: attachment.originalName, mimeType: attachment.mimeType };
}
