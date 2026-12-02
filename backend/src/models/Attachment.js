import mongoose from 'mongoose';

// Метаданные файла хранятся в MongoDB, а само содержимое остаётся в закрытой папке сервера.
// Общая схема для файла учителя (задание, материал) и файла ученика (ответ на задание).
export const attachmentSchema = new mongoose.Schema({
  storageName: { type: String, required: true },
  originalName: { type: String, required: true, maxlength: 255 },
  mimeType: { type: String, required: true, maxlength: 160 },
  size: { type: Number, required: true, min: 0 },
}, { _id: true });
