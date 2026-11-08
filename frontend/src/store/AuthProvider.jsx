import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../services/api.js';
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
