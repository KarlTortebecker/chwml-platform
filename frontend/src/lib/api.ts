import axios from 'axios';
import i18n from '../i18n';
import { db } from '../offline/db';
import { signalerEchecReseau, signalerSucces } from '../offline/connectivity';

declare module 'axios' {
  interface AxiosRequestConfig {
    /** Un 401 ne déconnecte pas : le moteur de synchronisation le gère lui-même (voir offline/sync.ts). */
    skipAuthRedirect?: boolean;
  }
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api/v1',
  // Sans délai, une requête sur un réseau mobile mourant reste pendue et
  // l'écran avec elle. L'échec déclenche le repli sur la copie locale.
  timeout: 30_000,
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
  (r) => {
    signalerSucces();
    return r;
  },
  async (err) => {
    if (!err.response) {
      // Pas de réponse du tout : réseau coupé, DNS, délai dépassé.
      signalerEchecReseau();
    } else if (err.response.status === 401 && !err.config?.url?.includes('/auth/login') && !err.config?.skipAuthRedirect) {
      // Jeton expiré. Si des saisies hors ligne attendent d'être envoyées, on
      // garde l'identité de l'utilisateur : la file lui appartient, elle
      // repartira à sa reconnexion au lieu d'être orpheline.
      let enAttente = 0;
      try {
        const id = JSON.parse(localStorage.getItem('chwml_user') ?? 'null')?.id;
        if (id) enAttente = await db.outbox.where('userId').equals(id).count();
      } catch {
        enAttente = 0;
      }
      localStorage.removeItem('chwml_token');
      if (!enAttente) localStorage.removeItem('chwml_user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  },
);
