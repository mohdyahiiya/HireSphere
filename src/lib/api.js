import axios from 'axios';
import { getSession } from './session.js';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  timeout: 10000,
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const session = getSession();
  const method = (config.method || 'get').toLowerCase();
  if (session?.csrfToken && !['get', 'head', 'options'].includes(method)) {
    config.headers['X-CSRF-Token'] = session.csrfToken;
  }
  return config;
});

export default api;
