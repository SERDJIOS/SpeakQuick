import { getAccessToken } from '../store/authStore.js';

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5050/api';

export async function apiRequest(path, { body, signal, method = 'GET' } = {}) {
  const token = getAccessToken();
  const multipart = body instanceof FormData;
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method, signal, credentials: 'omit',
      // Для FormData браузер сам добавляет boundary; JSON продолжает использовать прежний заголовок.
      headers: { ...(body && !multipart ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      ...(body ? { body: multipart ? body : JSON.stringify(body) } : {}),
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('Connection lost. Please try again.');
  }
  const data = response.status === 204 ? null : await response.json();
  if (!response.ok) {
    const error = new Error(data?.message || 'The request could not be completed.');
    error.status = response.status;
    throw error;
  }
  return data;
}

export async function downloadApiFile(path, filename) {
  const token = getAccessToken();
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      credentials: 'omit',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } catch {
    throw new Error('Connection lost. Please try again.');
  }

  if (!response.ok) throw new Error('The file could not be downloaded.');

  // Временная ссылка существует только во время скачивания и затем освобождается из памяти.
  const objectUrl = URL.createObjectURL(await response.blob());
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}
