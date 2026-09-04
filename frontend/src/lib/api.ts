import axios from 'axios';
import i18n from '../i18n';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api/v1',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('chwml_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  // S13 — le backend (nestjs-i18n) résout la langue des messages d'erreur
  // depuis cet en-tête, pour que les erreurs de validation reviennent dans
  // la langue actuellement choisie côté frontend.
  config.headers['X-Lang'] = i18n.language?.startsWith('en') ? 'en' : 'fr';
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401 && !err.config?.url?.includes('/auth/login')) {
      localStorage.removeItem('chwml_token');
      localStorage.removeItem('chwml_user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  },
);
