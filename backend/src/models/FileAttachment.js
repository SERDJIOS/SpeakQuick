import mongoose from 'mongoose';

// Метаданные файла хранятся в MongoDB, а само содержимое остаётся в закрытой папке сервера.
// Схема общая для заданий, материалов и ответов учеников.
export const fileAttachmentSchema = new mongoose.Schema({
  storageName: { type: String, required: true },
  originalName: { type: String, required: true, maxlength: 255 },
  mimeType: { type: String, required: true, maxlength: 160 },
  size: { type: Number, required: true, min: 0 },
}, { _id: true });

// Из загруженного multer-файла в базу попадают только безопасные метаданные.
export const attachmentFromFile = file => (file ? {
  storageName: file.filename,
  originalName: file.originalname,
  mimeType: file.mimetype,
  size: file.size,
} : undefined);

// Клиенту отдаются id, имя, тип и размер; внутреннее имя на диске не раскрывается.
export const attachmentView = attachment => (attachment ? {
  id: attachment._id.toString(), name: attachment.originalName,
  mimeType: attachment.mimeType, size: attachment.size,
} : null);
