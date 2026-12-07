import { createContext, useContext, useEffect, useState } from 'react';
import * as authApi from './api/auth.js';
import { setRequestSession } from './api/request.js';

const AuthContext = createContext(null);
const storageKey = 'reading-list-session';

function readSession() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    return typeof saved?.token === 'string' && saved.user ? saved : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readSession);
  const [message, setMessage] = useState('');
  const [checking, setChecking] = useState(() => Boolean(session));
  const [sessionError, setSessionError] = useState('');
  const [sessionAttempt, setSessionAttempt] = useState(0);
  const token = session?.token ?? null;

  function retrySession() {
    setSessionError('');
    setChecking(true);
    setSessionAttempt((previous) => previous + 1);
  }

  function logout(reason = '') {
    setRequestSession(null, null);
    localStorage.removeItem(storageKey);
    setSession(null);
    setChecking(false);
    setSessionError('');
    setMessage(reason);
  }

  setRequestSession(token, () => logout('Your session has expired.'));

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    authApi.readCurrentUser(controller.signal).then((user) => {
      if (controller.signal.aborted) return;
      const saved = { token, user };
      localStorage.setItem(storageKey, JSON.stringify(saved));
      setSession(saved);
    }).catch((error) => {
      if (!controller.signal.aborted && error.status !== 401) setSessionError(error.message);
    }).finally(() => {
      if (!controller.signal.aborted) setChecking(false);
    });
    return () => controller.abort();
  }, [token, sessionAttempt]);

  async function login(fields) {
    const saved = await authApi.login(fields);
    localStorage.setItem(storageKey, JSON.stringify(saved));
    setMessage('');
    setSession(saved);
  }

  return (
    <AuthContext.Provider value={{
      token, user: session?.user ?? null, checking, sessionError, retrySession, message, login, register: authApi.register, logout
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
