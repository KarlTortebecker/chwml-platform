import { create } from 'zustand';
import { api } from '../lib/api';
import type { ChampFormulaire, ConfigBase } from '../utils/champsPersonnalises';

const CLE_CACHE = 'chwml_formulaire';

interface Definition {
  version: number;
  champs: ChampFormulaire[];
  /** Réglages des champs de base (absents d'une copie locale ancienne). */
  base: ConfigBase[];
}

interface FormulaireState extends Definition {
  charge: boolean;
  /** Recharge la définition ; hors ligne, garde la dernière connue (copie locale). */
  charger: () => Promise<void>;
}

function lireCache(): Definition | null {
  try {
    const brut = localStorage.getItem(CLE_CACHE);
    return brut ? (JSON.parse(brut) as Definition) : null;
  } catch {
    return null;
  }
}

function ecrireCache(definition: Definition): void {
  try {
    localStorage.setItem(CLE_CACHE, JSON.stringify(definition));
  } catch {
    /* stockage plein ou refusé : le formulaire se rechargera en ligne */
  }
}

const initiale: Definition = { version: 0, champs: [], base: [], ...lireCache() };

/**
 * Champs ajoutés au formulaire de la fiche par l'administrateur. La dernière
 * définition connue est gardée sur l'appareil : un agent hors ligne saisit avec
 * le formulaire qu'il a vu la dernière fois, et le serveur tranche à la synchro.
 */
export const useFormulaire = create<FormulaireState>((set) => ({
  ...initiale,
  charge: false,
  charger: async () => {
    try {
      const { data } = await api.get<Definition>('/formulaire');
      ecrireCache(data);
      set({ version: data.version, champs: data.champs, base: data.base ?? [], charge: true });
    } catch {
      set({ charge: true });
    }
  },
}));
