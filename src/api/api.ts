// src/api/api.ts
import axios from 'axios';

const API_BASE = 'https://opal-acetonic-leota.ngrok-free.dev'; 

const api = axios.create({
  baseURL: `${API_BASE}/api`,
  timeout: 15000,
});

export default api;
