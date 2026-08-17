import { create } from 'zustand';
import { api } from '../lib/api';

export type Role =
  | 'ADMIN_NATIONAL'
  | 'POINT_FOCAL_REGIONAL'
  | 'EQUIPE_CADRE_DISTRICT'
  | 'RESPONSABLE_FOSA'
  | 'PARTENAIRE_TECHNIQUE'
  | 'UNITE_SIS_AUDIT'
  // legacy (Sprint S1 — garde la compatibilité avec les anciens tokens stockés)
  | 'ADMIN' | 'SUPERVISEUR' | 'AGENT_SAISIE' | 'LECTEUR';

export interface AuthUser {
  id: string;
  email: string;
  nom: string;
  prenom: string;
  roles: Role[];
  mustChangePassword: boolean;
}

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<{ mustChangePassword: boolean }>;
  logout: () => void;
  hasRole: (role: Role) => boolean;
  clearMustChangePassword: () => void;
}

const stored = localStorage.getItem('chwml_user');

export const useAuthStore = create<AuthState>((set, get) => ({
  user: stored ? JSON.parse(stored) : null,
  token: localStorage.getItem('chwml_token'),
  isLoading: false,

  login: async (email, password) => {
    set({ isLoading: true });
    try {
      const { data } = await api.post('/auth/login', { email, password });
      localStorage.setItem('chwml_token', data.access_token);
      localStorage.setItem('chwml_user', JSON.stringify(data.user));
      set({ token: data.access_token, user: data.user, isLoading: false });
      return { mustChangePassword: !!data.user.mustChangePassword };
    } catch (e) {
      set({ isLoading: false });
      throw e;
    }
  },

  logout: () => {
    localStorage.removeItem('chwml_token');
    localStorage.removeItem('chwml_user');
    set({ user: null, token: null });
  },

  hasRole: (role) => get().user?.roles.includes(role) ?? false,

  clearMustChangePassword: () => {
    const user = get().user;
    if (!user) return;
    const updated = { ...user, mustChangePassword: false };
    localStorage.setItem('chwml_user', JSON.stringify(updated));
    set({ user: updated });
  },
}));
