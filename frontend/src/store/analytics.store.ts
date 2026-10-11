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

export interface PointTaux {
  libelle: string;
  count: number;
  total: number;
}

export interface PointGeoTaux {
  label: string;
  count: number;
  total: number;
}

export interface Ventilation {
  parGeo: PointGeo[];
  parTypeContrat: { label: string; count: number }[];
  parPartenaire: { label: string; count: number }[];
}

interface ActivitesParMaladie {
  global: { count: number; total: number };
  parMaladie: PointTaux[];
  choix: string | null;
  parGeo: PointGeoTaux[];
}

export interface IndicateursTableauDeBord {
  nouveaux: PointGeo[];
  totalParGeo: PointGeo[];
  actifsParCategorie: PointCategorie[];
  parCategorie: { categorie: string; count: number }[];
  contractualisesParGeo: PointGeo[];
  besoinRenforcementParModule: PointModule[];
  demographie: {
    sexe: { label: string; count: number }[];
    tranches: { tranche: string; masculin: number; feminin: number; total: number }[];
  };
  echeancesContrat: Ventilation;
  motivationFinanciere: Ventilation;
  completude: {
    variable: string;
    variables: { variable: string; renseignes: number; total: number }[];
    parGeo: PointGeoTaux[];
  };
  formation: { parModule: PointTaux[]; choix: string | null; parGeo: PointGeoTaux[] };
  equipements: { parRessource: PointTaux[]; choix: string | null; parGeo: PointGeoTaux[] };
  intrants: { parRessource: PointTaux[]; choix: string | null; parGeo: PointGeoTaux[] };
  supervision: { reguliers: number; total: number; parGeo: PointGeoTaux[] };
  activitesCuratives: ActivitesParMaladie;
  activitesPreventives: ActivitesParMaladie;
}

export interface FiltresAnalytics {
  niveauGeo?: string;
  region?: string;
  departement?: string;
  district?: string;
  arrondissement?: string;
  commune?: string;
  aireSante?: string;
  periode?: string;
  typeContrat?: string;
  categorie?: string;
  partenaire?: string;
  /** Variable cartographiée de l'indicateur 9. */
  variable?: string;
  /** Éléments cartographiés des indicateurs 10, 12-13 et 15-16. */
  module?: string;
  equipement?: string;
  intrant?: string;
  maladieCurative?: string;
  maladiePreventive?: string;
}

interface AnalyticsState {
  indicateurs: IndicateursTableauDeBord | null;
  isLoading: boolean;
  fetchIndicateurs: (filtres: FiltresAnalytics) => Promise<void>;
}

/** Tableau de bord analytique (S17) — les 16 indicateurs de la spec du 2026-09-14. */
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
