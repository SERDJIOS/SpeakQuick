import { getAccessToken } from '../store/authStore.js';

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5050/api';

// ---- Пробуждение сервера ----
// Бесплатный хостинг усыпляет API после простоя; первое пробуждение занимает 30–60 секунд.
// Пока запрос висит дольше пары секунд, интерфейс показывает плашку «Сервер просыпается».
const wakeListeners = new Set();
let slowRequests = 0;
const notifyWake = () => wakeListeners.forEach(listener => listener(slowRequests > 0));
export function subscribeServerWake(listener) {
  wakeListeners.add(listener);
  listener(slowRequests > 0);
  return () => wakeListeners.delete(listener);
}

// Будим сервер, как только посетитель открыл сайт, — к нажатию «Войти» он уже проснётся.
let wakeStarted = false;
export function wakeServer() {
  if (wakeStarted) return;
  wakeStarted = true;
  fetch(`${API_BASE_URL}/health`, { credentials: 'omit', cache: 'no-store' }).catch(() => {});
}

const RETRY_WINDOW_MS = 90_000;
const SLOW_AFTER_MS = 2500;
const sleep = (ms, signal) => new Promise((resolve, reject) => {
  const timer = setTimeout(resolve, ms);
  signal?.addEventListener('abort', () => { clearTimeout(timer); reject(new DOMException('Aborted', 'AbortError')); }, { once: true });
});

export async function apiRequest(path, { body, signal, method = 'GET' } = {}) {
  const token = getAccessToken();
  const multipart = body instanceof FormData;
  const started = Date.now();
  const retryable = method === 'GET' || path === '/auth/login';
  let slow = false;
  const slowTimer = setTimeout(() => { slow = true; slowRequests += 1; notifyWake(); }, SLOW_AFTER_MS);
  try {
    for (let attempt = 0; ; attempt += 1) {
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
        // Сервер ещё поднимается — пробуем снова, пока не выйдет окно ожидания.
        // Повторяем только чтение и вход: изменения данных не задваиваем.
        if (retryable && Date.now() - started < RETRY_WINDOW_MS) { await sleep(Math.min(1500 * (attempt + 1), 6000), signal); continue; }
        throw new Error('Connection lost. Please try again.');
      }
      // 502/503/504 — хостинг ещё будит сервер.
      if ([502, 503, 504].includes(response.status) && retryable && Date.now() - started < RETRY_WINDOW_MS) {
        await sleep(Math.min(1500 * (attempt + 1), 6000), signal);
        continue;
      }
      const data = response.status === 204 ? null : await response.json().catch(() => null);
      if (!response.ok) {
        const error = new Error(data?.message || 'The request could not be completed.');
        error.status = response.status;
        throw error;
      }
      return data;
    }
  } finally {
    clearTimeout(slowTimer);
    if (slow) { slowRequests -= 1; notifyWake(); }
  }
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

// Открывает файл в новой вкладке: PDF, фото и документы телефон покажет сам, остальное скачает.
// Вкладка создаётся сразу по нажатию: Safari на iPhone блокирует окна, открытые после ожидания ответа.
export async function openApiFile(path) {
  const tab = window.open('', '_blank');
  try {
    const url = await createFileLink(path, 'open');
    if (tab) {
      tab.opener = null;
      tab.location.replace(url);
    } else {
      // Блокировщик всё же не дал открыть вкладку — открываем файл на месте.
      window.location.assign(url);
    }
  } catch (error) {
    tab?.close();
    throw error;
  }
}

// fetch не сообщает прогресс отправки, поэтому большие материалы загружаются через XHR.
export function uploadApiForm(path, body, onProgress, method = 'POST') {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open(method, `${API_BASE_URL}${path}`);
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
