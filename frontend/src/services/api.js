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

// Сервер выдаёт короткую ссылку, и браузер сохраняет файл потоком прямо на диск.
// Так скачиваются и многогигабайтные архивы, не занимая память вкладки.
export async function createFileLink(path, purpose = 'download') {
  const { url } = await apiRequest(`${path}/link`, { method: 'POST', body: { purpose } });
  return new URL(url, API_BASE_URL).href;
}

export async function downloadApiFile(path) {
  const anchor = document.createElement('a');
  anchor.href = await createFileLink(path);
  anchor.rel = 'noopener';
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
}

// fetch не сообщает прогресс отправки, поэтому большие материалы загружаются через XHR.
export function uploadApiForm(path, body, onProgress) {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('POST', `${API_BASE_URL}${path}`);
    const token = getAccessToken();
    if (token) request.setRequestHeader('Authorization', `Bearer ${token}`);
    request.upload.onprogress = event => {
      if (event.lengthComputable) onProgress?.(Math.round((event.loaded / event.total) * 100));
    };
    request.onload = () => {
      let data = null;
      try { data = request.responseText ? JSON.parse(request.responseText) : null; } catch { /* прокси может вернуть HTML */ }
      if (request.status >= 200 && request.status < 300) return resolve(data);
      const error = new Error(data?.message || (request.status === 413 ? 'The file is too large for the server.' : 'The request could not be completed.'));
      error.status = request.status;
      reject(error);
    };
    request.onerror = () => reject(new Error('Connection lost. Please try again.'));
    request.send(body);
  });
}
