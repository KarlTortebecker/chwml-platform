import { create } from 'zustand';
import { api } from '../lib/api';
import { ouvrirALaConnexion, verrouiller } from '../offline/deverrouillage';
import { purgerCopieLocale } from '../offline/db';

export type Role =
  | 'ADMIN_NATIONAL'
  | 'ADMIN_SYSTEME'
  | 'POINT_FOCAL_REGIONAL'
  | 'EQUIPE_CADRE_DISTRICT'
  | 'RESPONSABLE_FOSA'
  | 'PARTENAIRE_TECHNIQUE'
  | 'UNITE_SIS_AUDIT'
  // legacy (Sprint S1 — garde la compatibilité avec les anciens tokens stockés)
  | 'ADMIN' | 'SUPERVISEUR' | 'AGENT_SAISIE' | 'LECTEUR';

/**
 * Codes de permission du catalogue RBAC backend
 * (acces/constants/permissions.constants.ts). Typés ici pour que les gardes
 * d'affichage (`hasPermission`) ne reposent pas sur des chaînes libres.
 */
export type PermissionCode =
  | 'ASCP_CREATE' | 'ASCP_READ' | 'ASCP_UPDATE' | 'ASCP_VALIDATE' | 'ASCP_STATS_READ'
  | 'ASCP_SUBMIT' | 'ASCP_REGISTER' | 'ASCP_CONFIRM' | 'ASCP_IMPORT' | 'FORMULAIRE_MANAGE'
  | 'USER_CREATE' | 'USER_READ' | 'USER_UPDATE' | 'USER_DEACTIVATE'
  | 'ACCES_ROLE_ASSIGN' | 'AUDIT_READ' | 'REFERENTIEL_MANAGE' | 'ROLE_MANAGE' | 'GEO_READ'
  | 'DEMANDE_CREATE' | 'DEMANDE_READ' | 'DEMANDE_UPDATE' | 'DEMANDE_REVIEW'
  | 'DOUBLON_READ' | 'DOUBLON_MERGE'
  | 'FORMATION_READ' | 'FORMATION_MANAGE' | 'INCIDENT_READ' | 'INCIDENT_MANAGE';

export interface AuthUser {
  id: string;
  email: string;
  nom: string;
  prenom: string;
  roles: Role[];
  /**
   * Permissions effectives renvoyées par POST /auth/login. Absentes des
   * sessions ouvertes avant l'ajout du champ : `hasPermission` retombe alors
   * sur les rôles (voir PERMISSIONS_PAR_ROLE_REPLI).
   */
  permissions?: PermissionCode[];
  mustChangePassword: boolean;
}

/**
 * Repli quand `user.permissions` est absent (token stocké avant que l'API ne
 * renvoie les permissions). Reproduit ROLE_PERMISSIONS_MATRIX côté backend
 * pour les seuls rôles susceptibles d'agir sur les demandes et référentiels.
 */
const PERMISSIONS_PAR_ROLE_REPLI: Partial<Record<Role, PermissionCode[]>> = {
  ADMIN_NATIONAL: [
    'ASCP_CREATE', 'ASCP_READ', 'ASCP_UPDATE', 'ASCP_VALIDATE', 'ASCP_STATS_READ',
    'ASCP_SUBMIT', 'ASCP_REGISTER', 'ASCP_CONFIRM', 'ASCP_IMPORT', 'FORMULAIRE_MANAGE',
    'USER_CREATE', 'USER_READ', 'USER_UPDATE', 'USER_DEACTIVATE', 'ACCES_ROLE_ASSIGN',
    'AUDIT_READ', 'REFERENTIEL_MANAGE', 'ROLE_MANAGE', 'GEO_READ',
    'DEMANDE_CREATE', 'DEMANDE_READ', 'DEMANDE_UPDATE', 'DEMANDE_REVIEW',
    'DOUBLON_READ', 'DOUBLON_MERGE',
    'FORMATION_READ', 'FORMATION_MANAGE', 'INCIDENT_READ', 'INCIDENT_MANAGE',
  ],
  POINT_FOCAL_REGIONAL: [
    'ASCP_READ', 'ASCP_CONFIRM', 'ASCP_STATS_READ', 'GEO_READ',
    'DEMANDE_READ', 'DEMANDE_REVIEW', 'DOUBLON_READ', 'FORMATION_READ', 'FORMATION_MANAGE',
  ],
  EQUIPE_CADRE_DISTRICT: [
    'ASCP_CREATE', 'ASCP_READ', 'ASCP_UPDATE', 'ASCP_REGISTER', 'ASCP_SUBMIT', 'ASCP_STATS_READ', 'GEO_READ',
    'DEMANDE_CREATE', 'DEMANDE_READ', 'DEMANDE_UPDATE', 'DEMANDE_REVIEW',
    'DOUBLON_READ', 'DOUBLON_MERGE',
  ],
  ADMIN_SYSTEME: [
    'USER_CREATE', 'USER_READ', 'USER_UPDATE', 'USER_DEACTIVATE', 'ACCES_ROLE_ASSIGN',
    'ROLE_MANAGE', 'AUDIT_READ', 'REFERENTIEL_MANAGE', 'GEO_READ', 'ASCP_STATS_READ',
    'FORMATION_READ', 'INCIDENT_READ', 'INCIDENT_MANAGE',
  ],
  RESPONSABLE_FOSA: [
    'ASCP_CREATE', 'ASCP_READ', 'ASCP_UPDATE', 'ASCP_SUBMIT', 'GEO_READ',
    'DEMANDE_CREATE', 'DEMANDE_READ', 'DEMANDE_UPDATE',
  ],
  PARTENAIRE_TECHNIQUE: ['ASCP_STATS_READ'],
  UNITE_SIS_AUDIT: ['ASCP_READ', 'ASCP_STATS_READ', 'AUDIT_READ', 'DEMANDE_READ', 'DOUBLON_READ', 'FORMATION_READ', 'INCIDENT_READ', 'GEO_READ'],
  // Rôles hérités du sprint 1 : traités comme administrateurs.
  ADMIN: [
    'ASCP_CREATE', 'ASCP_READ', 'ASCP_UPDATE', 'ASCP_VALIDATE', 'ASCP_STATS_READ',
    'USER_CREATE', 'USER_READ', 'USER_UPDATE', 'USER_DEACTIVATE', 'ACCES_ROLE_ASSIGN',
    'AUDIT_READ', 'REFERENTIEL_MANAGE', 'ROLE_MANAGE', 'GEO_READ',
    'DEMANDE_CREATE', 'DEMANDE_READ', 'DEMANDE_UPDATE', 'DEMANDE_REVIEW',
  ],
};

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string, code?: string) => Promise<{ mustChangePassword: boolean }>;
  logout: () => void;
  hasRole: (role: Role) => boolean;
  hasPermission: (permission: PermissionCode) => boolean;
  clearMustChangePassword: () => void;
}

const stored = localStorage.getItem('chwml_user');

export const useAuthStore = create<AuthState>((set, get) => ({
  user: stored ? JSON.parse(stored) : null,
  token: localStorage.getItem('chwml_token'),
  isLoading: false,

  login: async (email, password, code) => {
    set({ isLoading: true });
    try {
      const { data } = await api.post('/auth/login', { email, password, ...(code ? { code } : {}) });
      // Autre agent sur le même appareil : la copie locale de son prédécesseur
      // ne doit pas lui rester accessible (saisies en attente exceptées).
      if (localStorage.getItem('chwml_dernier_utilisateur') !== data.user.id) {
        await purgerCopieLocale();
      }
      localStorage.setItem('chwml_dernier_utilisateur', data.user.id);
      // Ouvre (ou crée) la clé qui protège la copie locale : le mot de passe vient d'être accepté par le serveur.
      await ouvrirALaConnexion(data.user.id, password);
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
    void purgerCopieLocale();
    verrouiller();
    set({ user: null, token: null });
  },

  hasRole: (role) => get().user?.roles.includes(role) ?? false,

  hasPermission: (permission) => {
    const user = get().user;
    if (!user) return false;
    if (user.permissions?.length) return user.permissions.includes(permission);
    // Session ouverte avant que /auth/login ne renvoie les permissions.
    return user.roles.some((r) =>
      (PERMISSIONS_PAR_ROLE_REPLI[r] ?? []).includes(permission),
    );
  },

  clearMustChangePassword: () => {
    const user = get().user;
    if (!user) return;
    const updated = { ...user, mustChangePassword: false };
    localStorage.setItem('chwml_user', JSON.stringify(updated));
    set({ user: updated });
  },
}));
