// src/contexts/AuthContext.tsx
import React, { createContext, useContext, useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import axios from 'axios';

let accessToken: string | null = null;
const setAccessToken = (t: string | null): void => { accessToken = t; };

export const API_BASE = 'https://opal-acetonic-leota.ngrok-free.dev';
const api = axios.create({ baseURL: `${API_BASE}/api`, timeout: 30000 });

// Request interceptor: pastikan headers ada
api.interceptors.request.use(cfg => {
  if (accessToken) {
    cfg.headers.Authorization = `Bearer ${accessToken}`;
  }
  return cfg;
}, err => Promise.reject(err));

// Optional: response interceptor to auto-logout on 401
api.interceptors.response.use(
  r => r,
  async (error) => {
    if (error?.response?.status === 401) {
      // jika Anda ingin otomatis logout pada 401:
      await SecureStore.deleteItemAsync('access_token');
      setAccessToken(null);
      // Anda bisa emit event atau callback untuk redirect/login screen
    }
    return Promise.reject(error);
  }
);

export default api;

const AuthContext = createContext<any>(null);

export function AuthProvider({ children }: any) {
  const [user, setUser] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  // Cek token saat app dibuka — baca access_token (bukan refresh_token)
  useEffect(() => {
    (async () => {
      try {
        const token = await SecureStore.getItemAsync('access_token');
        if (token) {
          setAccessToken(token);
          // optional: verify token by fetching /auth/me
          try {
            const res = await api.get('/auth/me');
            setUser(res.data);
          } catch {
            // tidak valid -> hapus
            await SecureStore.deleteItemAsync('access_token');
            setAccessToken(null);
            setUser(null);
          }
        }
      } catch (e) {
        console.warn('Error reading token on startup', e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const login = async (email: string, password: string) => {
    try {
      const r = await api.post('/auth/login', { email, password });
      const token = r.data?.access_token;
      if (!token) throw new Error('No access_token in response');
      await SecureStore.setItemAsync('access_token', token);
      setAccessToken(token);
      setUser(r.data.user);
      return r.data;
    } catch (err: any) {
      console.log('LOGIN ERROR:', {
        message: err.message,
        responseData: err.response?.data,
        status: err.response?.status,
      });
      throw err;
    }
  };

  const logout = async () => {
    try {
      // coba panggil logout pada server (jika ada)
      await api.post('/auth/logout').catch(() => {});
    } finally {
      await SecureStore.deleteItemAsync('access_token');
      setAccessToken(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
