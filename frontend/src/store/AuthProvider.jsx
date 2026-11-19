import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../services/api.js';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { clearAccessToken, getAccessToken, saveAccessToken } from './authStore.js';

const AuthContext = createContext(null);
export const workspacePath = user => user.role === 'student' ? '/student' : '/teacher';

export function AuthProvider({ children }) {
  const [token, setToken] = useState(getAccessToken);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const logout = useCallback(() => {
    clearAccessToken();
    setToken(null);
    setUser(null);
    setError('');
  }, []);

  useEffect(() => {
    if (!token) { setLoading(false); return; }
    const controller = new AbortController();
    setLoading(true);
    setError('');
    apiRequest('/auth/me', { signal: controller.signal })
      .then(data => setUser(data.user))
      .catch(error => {
        if (error.name === 'AbortError') return;
        if (error.status === 401) logout();
        else setError(error.message);
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [token, retry, logout]);

  // Сервер пишет письма на языке сайта и указывает время уроков по часам пользователя,
  // поэтому сайт сообщает ему язык и часовой пояс, когда они расходятся с сохранёнными.
  const { language } = useI18n();
  useEffect(() => {
    if (!user) return;
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const changes = {
      ...(user.locale !== language ? { locale: language } : {}),
      ...(timeZone && user.timeZone !== timeZone ? { timeZone } : {}),
    };
    if (!Object.keys(changes).length) return;
    apiRequest('/auth/me', { method: 'PATCH', body: changes })
      .then(data => setUser(current => (current?.id === data.user.id ? { ...current, locale: data.user.locale, timeZone: data.user.timeZone } : current)))
      .catch(() => {});
  }, [user?.id, user?.locale, user?.timeZone, language]);

  const acceptSession = data => {
    saveAccessToken(data.token);
    setToken(data.token);
    setUser(data.user);
    setError('');
  };
  return (
    <AuthContext.Provider value={{ user, token, loading, error, acceptSession, logout, setUser, retry: () => setRetry(value => value + 1) }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
