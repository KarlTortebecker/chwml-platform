import { create } from 'zustand';
import { api } from '../lib/api';
import i18n from '../i18n';

export interface UserRole {
  assignmentId: string;
  code: string;
  libelle: string;
}

export interface ManagedUser {
  id: string;
  email: string;
  nom: string;
  prenom: string;
  actif: boolean;
  createdAt: string;
  /** Dernière connexion réussie (null = jamais connecté). */
  derniereConnexion: string | null;
  /** Compte actif sans connexion depuis plus de 90 jours (POS-05). */
  inactif?: boolean;
  roles: UserRole[];
}

export interface CreateUserPayload {
  email: string;
  password: string;
  nom: string;
  prenom: string;
  roleId?: string;
  perimetreLocaliteId?: string;
  /** Justification d'une dérogation à la formation préalable (POS-07), si aucune formation validée n'est au journal. */
  derogationFormation?: string;
}

export interface UpdateUserPayload {
  email?: string;
  nom?: string;
  prenom?: string;
}

export interface AssignerRolePayload {
  userId: string;
  roleId: string;
  perimetreLocaliteId?: string;
}

interface UsersState {
  users: ManagedUser[];
  isLoading: boolean;
  error: string | null;
  fetchUsers: () => Promise<void>;
  createUser: (payload: CreateUserPayload) => Promise<void>;
  updateUser: (id: string, payload: UpdateUserPayload) => Promise<void>;
  resetPassword: (id: string, newPassword: string) => Promise<void>;
  desactiverUser: (id: string) => Promise<void>;
  activerUser: (id: string) => Promise<void>;
  assignerRole: (payload: AssignerRolePayload) => Promise<void>;
  revoquerRole: (assignmentId: string, userId: string) => Promise<void>;
}

export const useUsersStore = create<UsersState>((set, get) => ({
  users: [],
  isLoading: false,
  error: null,

  fetchUsers: async () => {
    set({ isLoading: true, error: null });
    try {
      const { data } = await api.get<ManagedUser[]>('/users');
      set({ users: data, isLoading: false });
    } catch {
      set({ error: i18n.t('users:errors.load'), isLoading: false });
    }
  },

  createUser: async (payload) => {
    const { data } = await api.post<ManagedUser>('/users', payload);
    const withRoles = { ...data, roles: [] };
    set({ users: [withRoles, ...get().users] });
  },

  updateUser: async (id, payload) => {
    const { data } = await api.patch<ManagedUser>(`/users/${id}`, payload);
    set({
      users: get().users.map((u) => (u.id === id ? { ...u, ...data } : u)),
    });
  },

  resetPassword: async (id, newPassword) => {
    await api.patch(`/users/${id}/reset-password`, { newPassword });
  },

  desactiverUser: async (id) => {
    const { data } = await api.patch<ManagedUser>(`/users/${id}/desactiver`);
    set({
      users: get().users.map((u) => (u.id === id ? { ...u, actif: data.actif } : u)),
    });
  },

  activerUser: async (id) => {
    const { data } = await api.patch<ManagedUser>(`/users/${id}/activer`);
    set({
      users: get().users.map((u) => (u.id === id ? { ...u, actif: data.actif } : u)),
    });
  },

  assignerRole: async (payload) => {
    await api.post('/acces/affectations', payload);
    const { data } = await api.get<ManagedUser[]>('/users');
    set({ users: data });
  },

  revoquerRole: async (assignmentId, userId) => {
    await api.delete(`/acces/affectations/${assignmentId}`);
    set({
      users: get().users.map((u) =>
        u.id === userId
          ? { ...u, roles: u.roles.filter((r) => r.assignmentId !== assignmentId) }
          : u,
      ),
    });
  },
}));
