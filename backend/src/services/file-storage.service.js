import { createReadStream } from 'node:fs';
import { access, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, ListObjectsV2Command, S3Client } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../config/env.js';
import { HOMEWORK_UPLOAD_DIR } from '../config/uploads.js';
import { ApiError } from '../utils/ApiError.js';

// Файлы заданий, ответов и материалов хранятся в Cloudflare R2 (S3-совместимое хранилище).
// Диск Render очищается при каждом перезапуске, поэтому на сервере файл лежит только во время загрузки.
// Без настроек хранилища (тесты, временные стенды) файлы, как раньше, остаются в папке на диске.
let client = null;
export const cloudStorageEnabled = () => Boolean(env.storage.bucket && env.storage.endpoint);
function cloud() {
  if (!client) {
    client = new S3Client({
      region: 'auto',
      endpoint: env.storage.endpoint,
      credentials: { accessKeyId: env.storage.accessKeyId, secretAccessKey: env.storage.secretAccessKey },
      // Адрес вида <хранилище>/<бакет>/<файл>: R2 его поддерживает при любом имени бакета.
      forcePathStyle: true,
      // R2 не принимает необязательные контрольные суммы, которые новые версии SDK добавляют сами.
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });
  }
  return client;
}
// Тесты подставляют поддельный клиент, чтобы не ходить в сеть.
export function setStorageClientForTests(fake) { client = fake; }

const localPath = storageName => join(HOMEWORK_UPLOAD_DIR, storageName);
const objectKey = storageName => `files/${storageName}`;

// Сколько байт сейчас занято в хранилище — по самому бакету, а не по базе, чтобы учесть всё.
export async function storedBytes() {
  let total = 0;
  let token;
  do {
    const page = await cloud().send(new ListObjectsV2Command({ Bucket: env.storage.bucket, Prefix: 'files/', ContinuationToken: token }));
    for (const item of page.Contents || []) total += item.Size || 0;
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
  return total;
}

// Байты загрузок, которые прямо сейчас идут в хранилище: две одновременные загрузки не проскочат лимит вместе.
let reservedBytes = 0;

// Переносит загруженный multer файл в хранилище и убирает его с диска сервера.
// Большие видео уходят частями, поэтому память сервера не забивается.
// Бесплатно в R2 — 10 ГБ; лимит (по умолчанию 9 ГБ) не даёт выйти за бесплатный объём и получить счёт.
export async function persistUpload(file) {
  if (!file || !cloudStorageEnabled()) return;
  reservedBytes += file.size;
  try {
    if (await storedBytes() + reservedBytes > env.storage.limitBytes) {
      throw new ApiError(507, `File storage is full (limit ${formatGb(env.storage.limitBytes)}). Delete old materials to free up space.`);
    }
    await new Upload({
      client: cloud(),
      params: { Bucket: env.storage.bucket, Key: objectKey(file.filename), Body: createReadStream(file.path), ContentType: 'application/octet-stream' },
      queueSize: 2,
      partSize: 16 * 1024 * 1024,
    }).done();
  } finally {
    reservedBytes -= file.size;
  }
  await unlink(file.path).catch(() => {});
}

const formatGb = bytes => `${+(bytes / 1024 ** 3).toFixed(1)} GB`;

// Загрузка не пригодилась (ответ отклонён, задание не сохранилось): убираем файл отовсюду.
export async function discardUpload(file) {
  if (!file) return;
  await unlink(file.path).catch(() => {});
  await removeStoredFile(file.filename);
}

export async function removeStoredFile(storageName) {
  if (!storageName) return;
  await unlink(localPath(storageName)).catch(() => {});
  if (cloudStorageEnabled()) {
    await cloud().send(new DeleteObjectCommand({ Bucket: env.storage.bucket, Key: objectKey(storageName) })).catch(() => {});
  }
}

// Где лежит файл: 'cloud', 'local' (старые файлы на диске, локальная копия сайта) или null — файла нет.
export async function locateFile(storageName) {
  if (cloudStorageEnabled()) {
    try {
      await cloud().send(new HeadObjectCommand({ Bucket: env.storage.bucket, Key: objectKey(storageName) }));
      return 'cloud';
    } catch (error) {
      if (error?.$metadata?.httpStatusCode !== 404 && error?.name !== 'NotFound') throw error;
    }
  }
  return access(localPath(storageName)).then(() => 'local', () => null);
}

// Подписанная ссылка прямо в хранилище: браузер скачивает или смотрит файл оттуда, минуя сервер сайта.
// Перемотка видео работает, потому что хранилище само отвечает на Range-запросы.
export async function signedFileUrl(storageName, { name, contentType, inline, expiresIn }) {
  const disposition = `${inline ? 'inline' : 'attachment'}; filename="${asciiName(name)}"; filename*=UTF-8''${encodeURIComponent(name)}`;
  return getSignedUrl(cloud(), new GetObjectCommand({
    Bucket: env.storage.bucket,
    Key: objectKey(storageName),
    ResponseContentDisposition: disposition,
    ResponseContentType: contentType,
    ResponseCacheControl: 'private, max-age=3600',
  }), { expiresIn });
}

// Запасное имя для старых браузеров: только латиница, без кавычек и переводов строк.
const asciiName = name => String(name).normalize('NFKD').replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_') || 'file';

export const localFilePath = localPath;
