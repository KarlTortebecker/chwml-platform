import { create } from 'zustand';
import { api } from '../lib/api';

export interface PointGeo {
  label: string;
  count: number;
}

export interface PointCategorie {
  categorie: string;
  actifs: number;
  total: number;
}

export interface PointModule {
  module: string;
  demandeurs: number;
  total: number;
}

export interface IndicateursTableauDeBord {
  nouveaux: PointGeo[];
  totalParGeo: PointGeo[];
  actifsParCategorie: PointCategorie[];
  parCategorie: { categorie: string; count: number }[];
  contractualisesParGeo: PointGeo[];
  besoinRenforcementParModule: PointModule[];
}

export interface FiltresAnalytics {
  niveauGeo?: string;
  region?: string;
  periode?: string;
  typeContrat?: string;
  categorie?: string;
}

interface AnalyticsState {
  indicateurs: IndicateursTableauDeBord | null;
  isLoading: boolean;
  fetchIndicateurs: (filtres: FiltresAnalytics) => Promise<void>;
}

/** Tableau de bord analytique (S17) — les 6 indicateurs retenus dans la spec du 2026-09-14. */
export const useAnalyticsStore = create<AnalyticsState>((set) => ({
  indicateurs: null,
  isLoading: false,

  fetchIndicateurs: async (filtres) => {
    set({ isLoading: true });
    try {
      const params = Object.fromEntries(
        Object.entries(filtres).filter(([, v]) => v !== undefined && v !== ''),
      );
      const { data } = await api.get<IndicateursTableauDeBord>('/ascp/analytics', { params });
      set({ indicateurs: data, isLoading: false });
    } catch {
      set({ isLoading: false });
    }
  },
}));
