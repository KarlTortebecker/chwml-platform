import { create } from 'zustand';
import { api } from '../lib/api';

export interface Ascp {
  id: string;
  codeAscp?: string;
  nomComplet: string;
  prenom: string;
  sexe?: 'MASCULIN' | 'FEMININ';
  telephone?: string;
  statutFonctionnel: 'ACTIF' | 'INACTIF' | 'DECEDE';
  valide: boolean;
  createdAt: string;
  [key: string]: unknown;
}

/** @deprecated use Ascp */
export type Agent = Ascp;

export interface AgentsPage {
  data: Ascp[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface AgentStats {
  total: number;
  actifs: number;
  inactifs: number;
  parRegion?: { region: string; count: string }[];
}

interface AgentsState {
  page: AgentsPage | null;
  stats: AgentStats | null;
  selected: Ascp | null;
  isLoading: boolean;
  fetchAgents: (params?: Record<string, unknown>) => Promise<void>;
  fetchStats: () => Promise<void>;
  fetchOne: (id: string) => Promise<void>;
  createAgent: (dto: Partial<Ascp>) => Promise<Ascp>;
  updateAgent: (id: string, dto: Partial<Ascp>) => Promise<Ascp>;
  validerAgent: (id: string) => Promise<Ascp>;
  rejeterAgent: (id: string) => Promise<Ascp>;
}

export const useAgentsStore = create<AgentsState>((set) => ({
  page: null,
  stats: null,
  selected: null,
  isLoading: false,

  fetchAgents: async (params = {}) => {
    set({ isLoading: true });
    try {
      const { data } = await api.get('/ascp', { params });
      set({ page: data, isLoading: false });
    } catch {
      set({ isLoading: false });
    }
  },

  fetchStats: async () => {
    const { data } = await api.get('/ascp/stats');
    set({ stats: data });
  },

  fetchOne: async (id) => {
    const { data } = await api.get(`/ascp/${id}`);
    set({ selected: data });
  },

  createAgent: async (dto) => {
    const { data } = await api.post('/ascp', dto);
    return data;
  },

  updateAgent: async (id, dto) => {
    const { data } = await api.patch(`/ascp/${id}`, dto);
    return data;
  },

  validerAgent: async (id) => {
    const { data } = await api.patch(`/ascp/${id}/valider`);
    set((s) => ({ selected: s.selected?.id === id ? { ...s.selected, valide: true } : s.selected }));
    return data;
  },

  rejeterAgent: async (id) => {
    const { data } = await api.patch(`/ascp/${id}/rejeter`);
    set((s) => ({ selected: s.selected?.id === id ? { ...s.selected, valide: false } : s.selected }));
    return data;
  },
}));
