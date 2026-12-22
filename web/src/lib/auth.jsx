import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setAuthToken } from './api.js';

const KEY = 'renflex-session';
const read = () => {
  try {
    return localStorage.getItem(KEY) || null;
  } catch {
    return null;
  }
};
const write = (t) => {
  try {
    if (t) localStorage.setItem(KEY, t);
    else localStorage.removeItem(KEY);
  } catch {
    /* sin storage: la sesión dura lo que la pestaña */
  }
};

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => {
    const t = read();
    setAuthToken(t);
    return t;
  });
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(Boolean(token));

  const start = useCallback((session) => {
    write(session.token);
    setAuthToken(session.token);
    setToken(session.token);
    setUser(session.user);
    return session.user;
  }, []);

  const logout = useCallback(() => {
    write(null);
    setAuthToken(null);
    setToken(null);
    setUser(null);
  }, []);

  // Al abrir la web con una sesión guardada, trae el usuario (o la descarta si venció)
  useEffect(() => {
    if (!token || user) return;
    let alive = true;
    api
      .me()
      .then((u) => alive && setUser(u))
      .catch(() => alive && logout())
      .finally(() => alive && setChecking(false));
    return () => {
      alive = false;
    };
  }, [token, user, logout]);

  const value = useMemo(
    () => ({
      user,
      checking,
      isAdmin: user?.role === 'ADMIN',
      login: async (email, password) => start(await api.login({ email, password })),
      register: async (data) => start(await api.register(data)),
      updateProfile: async (data) => {
        const u = await api.updateMe(data);
        setUser(u);
        return u;
      },
      logout,
    }),
    [user, checking, start, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
