import { create } from 'zustand';
import { api } from '../lib/api';

export interface Agent {
  id: string;
  codeAscpNational?: string;
  nom: string;
  prenom: string;
  sexe?: 'M' | 'F';
  telephone?: string;
  region?: string;
  departement?: string;
  arrondissement?: string;
  aireDeService?: string;
  statutActivite: 'ACTIF' | 'INACTIF' | 'SUSPENDU';
  dateDebutService?: string;
  structureRattachement?: string;
  valide: boolean;
  createdAt: string;
  [key: string]: unknown;
}

export interface AgentsPage {
  data: Agent[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface AgentStats {
  total: number;
  actifs: number;
  inactifs: number;
  parRegion: { region: string; count: string }[];
}

interface AgentsState {
  page: AgentsPage | null;
  stats: AgentStats | null;
  selected: Agent | null;
  isLoading: boolean;
  fetchAgents: (params?: Record<string, unknown>) => Promise<void>;
  fetchStats: () => Promise<void>;
  fetchOne: (id: string) => Promise<void>;
  createAgent: (dto: Partial<Agent>) => Promise<Agent>;
  updateAgent: (id: string, dto: Partial<Agent>) => Promise<Agent>;
}

export const useAgentsStore = create<AgentsState>((set) => ({
  page: null,
  stats: null,
  selected: null,
  isLoading: false,

  fetchAgents: async (params = {}) => {
    set({ isLoading: true });
    const { data } = await api.get('/agents', { params });
    set({ page: data, isLoading: false });
  },

  fetchStats: async () => {
    const { data } = await api.get('/agents/stats');
    set({ stats: data });
  },

  fetchOne: async (id) => {
    const { data } = await api.get(`/agents/${id}`);
    set({ selected: data });
  },

  createAgent: async (dto) => {
    const { data } = await api.post('/agents', dto);
    return data;
  },

  updateAgent: async (id, dto) => {
    const { data } = await api.patch(`/agents/${id}`, dto);
    return data;
  },
}));
