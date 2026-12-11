
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import i18n from '../i18n';

const AuthContext = createContext(null);

function safeReadJson(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [user, setUser] = useState(() => safeReadJson('user'));
  const [herd, setHerd] = useState(() => safeReadJson('herd'));
  const [veterinarianProfile, setVeterinarianProfile] = useState(() => safeReadJson('veterinarianProfile'));
  const [language, setLanguage] = useState(() => localStorage.getItem('preferredLanguage') || 'en');
  const [initializing, setInitializing] = useState(Boolean(localStorage.getItem('token')));

  const api = useMemo(() => {
    const instance = axios.create({
      baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000'
    });

    instance.interceptors.request.use((config) => {
      const currentToken = localStorage.getItem('token') || token;
      if (currentToken) {
        config.headers.Authorization = `Bearer ${currentToken}`;
      }
      return config;
    });

    return instance;
  }, [token]);

  useEffect(() => {
    if (token) localStorage.setItem('token', token);
    else localStorage.removeItem('token');
  }, [token]);

  useEffect(() => {
    if (user) localStorage.setItem('user', JSON.stringify(user));
    else localStorage.removeItem('user');
  }, [user]);

  useEffect(() => {
    if (herd) localStorage.setItem('herd', JSON.stringify(herd));
    else localStorage.removeItem('herd');
  }, [herd]);

  useEffect(() => {
    if (veterinarianProfile) {
      localStorage.setItem('veterinarianProfile', JSON.stringify(veterinarianProfile));
    } else {
      localStorage.removeItem('veterinarianProfile');
    }
  }, [veterinarianProfile]);

  useEffect(() => {
    localStorage.setItem('preferredLanguage', language);
    if (i18n.language !== language) {
      i18n.changeLanguage(language);
    }
  }, [language]);

  const applySessionPayload = useCallback((data) => {
    if (data.token) setToken(data.token);

    if (data.user) {
      setUser(data.user);
      if (data.user.preferredLanguage) {
        setLanguage(data.user.preferredLanguage);
      }
    }

    setHerd(data.herd || null);
    setVeterinarianProfile(data.veterinarianProfile || null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!token) {
      setInitializing(false);
      return;
    }

    try {
      const res = await api.get('/api/auth/me');
      applySessionPayload(res.data);
    } catch (err) {
      if (err?.response?.status === 401) {
        setToken(null);
        setUser(null);
        setHerd(null);
        setVeterinarianProfile(null);
      }
    } finally {
      setInitializing(false);
    }
  }, [token, api, applySessionPayload]);

  useEffect(() => {
    void refreshProfile();
  }, [refreshProfile]);

  async function login(payload) {
    const res = await api.post('/api/auth/login', payload);
    applySessionPayload(res.data);
    return res.data;
  }

  async function register(payload) {
    const res = await api.post('/api/auth/register', payload);
    applySessionPayload(res.data);
    return res.data;
  }

  async function googlePreview(idToken) {
    const res = await api.post('/api/auth/google/preview', { idToken });
    return res.data;
  }

  async function googleLogin(idToken) {
    const res = await api.post('/api/auth/google/login', { idToken });
    applySessionPayload(res.data);
    return res.data;
  }

  async function googleRegister(idToken, payload) {
    const res = await api.post('/api/auth/google/register', {
      ...payload,
      idToken
    });
    applySessionPayload(res.data);
    return res.data;
  }

  async function changeLanguage(lang) {
    setLanguage(lang);

    if (token && user) {
      try {
        const res = await api.patch('/api/auth/language', {
          preferredLanguage: lang
        });
        if (res.data?.user) setUser(res.data.user);
      } catch {
        // Keep local language preference even if offline.
      }
    }
  }

  function logout() {
    setToken(null);
    setUser(null);
    setHerd(null);
    setVeterinarianProfile(null);

    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('herd');
    localStorage.removeItem('veterinarianProfile');
  }

  const value = {
    token,
    user,
    herd,
    veterinarianProfile,
    language,
    initializing,
    api,
    login,
    register,
    googlePreview,
    googleLogin,
    googleRegister,
    logout,
    changeLanguage,
    refreshProfile
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
