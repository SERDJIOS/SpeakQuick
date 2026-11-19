import mongoose from 'mongoose';

export const USER_ROLES = {
  STUDENT: 'student',
  TEACHER: 'teacher',
  ADMIN: 'admin',
};

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: Object.values(USER_ROLES),
      default: USER_ROLES.STUDENT,
      index: true,
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    resetPasswordTokenHash: {
      type: String,
      select: false,
    },
    resetPasswordExpiresAt: {
      type: Date,
      select: false,
    },
    lastLoginAt: {
      type: Date,
    },
    // Язык сайта и часовой пояс: письма приходят на этом языке, время уроков — по этим часам.
    locale: { type: String, enum: ['en', 'de', 'es', 'ru'] },
    timeZone: { type: String, maxlength: 64 },
    // Фото профиля хранится в базе: диск сервера на хостинге не переживает перезапуск.
    // Клиент заранее ужимает его до небольшого квадрата, поэтому документ остаётся лёгким.
    avatar: {
      data: { type: Buffer, select: false },
      mimeType: { type: String, select: false },
    },
    // Номер версии фото попадает в ссылку: новое фото сразу обходит кэш браузера.
    avatarVersion: {
      type: Number,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    role: this.role,
    emailVerified: this.emailVerified,
    avatarVersion: this.avatarVersion ?? null,
    locale: this.locale ?? null,
    timeZone: this.timeZone ?? null,
    lastLoginAt: this.lastLoginAt,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const User = mongoose.model('User', userSchema);
