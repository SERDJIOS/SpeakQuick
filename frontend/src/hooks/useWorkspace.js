import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { API_BASE_URL, apiRequest } from '../services/api.js';
import { useAuth } from '../store/AuthProvider.jsx';

export function useWorkspace() {
  const { token, logout } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [connected, setConnected] = useState(false);
  const request = useRef(null);

  const refresh = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setRefreshing(true);
    try {
      const result = await apiRequest('/workspace', { signal: controller.signal });
      setData(result);
      setError('');
    } catch (error) {
      if (error.name === 'AbortError') return;
      if (error.status === 401) logout();
      else setError(error.message);
    } finally {
      if (!controller.signal.aborted) setRefreshing(false);
    }
  }, [logout]);

  useEffect(() => {
    refresh();
    let timer;
    const socket = io(new URL(API_BASE_URL, window.location.origin).origin, { auth: { token } });
    socket.on('connect', () => { setConnected(true); refresh(); });
    socket.on('disconnect', () => setConnected(false));
    socket.on('connect_error', () => setConnected(false));
    socket.on('workspace:updated', () => {
      clearTimeout(timer);
      timer = setTimeout(refresh, 80);
    });
    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);
    return () => {
      clearTimeout(timer);
      socket.disconnect();
      request.current?.abort();
      window.removeEventListener('focus', onFocus);
    };
  }, [token, refresh]);

  return { data, error, connected, refreshing, refresh };
}
