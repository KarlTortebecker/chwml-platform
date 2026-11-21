import { create } from 'zustand';
import { api } from '../lib/api';
import type { ActionValidation } from '../utils/validationAscp';
import { db } from '../offline/db';
import { estEnLigne, estErreurReseau } from '../offline/connectivity';
import { enfilerCreation, enfilerModification, fichesVisibles, lireFiche, nouvelUuid } from '../offline/outbox';
import { interroger } from '../offline/queryLocal';
import { utilisateurCourant } from '../offline/session';
import { synchroniser, televerserPhotoLocale, useSynchro } from '../offline/sync';
import { filtresDepuisParams, triDepuisParams } from '../utils/filtresAscp';

export interface Ascp {
  id: string;
  codeAscp?: string;
  nomComplet: string;
  prenom: string;
  sexe?: 'MASCULIN' | 'FEMININ';
  telephone?: string;
  statutFonctionnel: 'ACTIF' | 'INACTIF' | 'DECEDE';
  valide: boolean;
  statutValidation?: string;
  motifRejet?: string | null;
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

/** Indicateurs du tableau de bord (`GET /ascp/stats`). */
export interface AgentStats {
  total: number;
  actifs: number;
  inactifs: number;
  decedes: number;
  valides: number;
  /** Fiches en attente d'une étape de validation depuis plus de 10 jours ouvrables (POS-01). */
  enRetard: number;
  brouillons: number;
  nouveauxMois: number;
  nouveauxMoisPrecedent: number;
  femmes: number;
  hommes: number;
  /** Null tant qu'aucune date de naissance n'est renseignée. */
  ageMoyen: number | null;
  besoinRenforcement: number;
  contractualises: number;
  parRegion: { region: string; count: number }[];
  parDepartement: { departement: string; region: string | null; count: number }[];
  parTrancheAge: { tranche: string; masculin: number; feminin: number; total: number }[];
  /** 12 derniers mois, `mois` au format AAAA-MM. */
  evolutionMensuelle: { mois: string; count: number }[];
  parCategorie: { categorie: string; count: number }[];
  parNiveauScolaire: { niveau: string; count: number }[];
}

/** D'où viennent les données affichées : le serveur, ou la copie de l'appareil. */
export type SourceDonnees = 'serveur' | 'local';

/** Options d'enregistrement : une photo prise hors ligne attend son envoi dans la base locale. */
export interface OptionsEnregistrement {
  photoLocalId?: string;
}

/** Vrai si l'enregistrement a été mis en file d'attente au lieu d'être envoyé au serveur. */
export const estEnFile = (resultat: unknown): boolean =>
  !!(resultat as { _queued?: boolean } | undefined)?._queued;

interface AgentsState {
  page: AgentsPage | null;
  pageSource: SourceDonnees;
  stats: AgentStats | null;
  /** Date (ms) à laquelle les stats affichées ont été reçues, si ce sont celles d'une copie ; null si elles sont fraîches. */
  statsCopieDu: number | null;
  selected: Ascp | null;
  selectedSource: SourceDonnees;
  /** Fiche absente de la copie locale alors que le serveur est injoignable. */
  ficheIndisponible: boolean;
  isLoading: boolean;
  fetchAgents: (params?: Record<string, unknown>) => Promise<void>;
  fetchStats: () => Promise<void>;
  fetchOne: (id: string) => Promise<void>;
  createAgent: (dto: Partial<Ascp>, options?: OptionsEnregistrement) => Promise<Ascp>;
  updateAgent: (id: string, dto: Partial<Ascp>, options?: OptionsEnregistrement) => Promise<Ascp>;
  /** Fait avancer la fiche d'une étape de la chaîne de validation (en ligne seulement). */
  transiterAgent: (id: string, action: ActionValidation, motif?: string) => Promise<Ascp>;
}

/**
 * Numéro de la dernière requête de liste lancée : quand plusieurs filtres
 * changent coup sur coup, seule la réponse de la plus récente est retenue —
 * sinon une réponse lente périmée écraserait la liste à jour.
 */
let derniereRequeteListe = 0;

/** Même requête que `GET /ascp`, sur la copie de l'appareil. Les paramètres sont ceux de l'URL de l'API. */
async function pageLocale(params: Record<string, unknown>): Promise<AgentsPage> {
  const sp = new URLSearchParams(
    Object.entries(params)
      .filter(([, v]) => v != null && v !== '')
      .map(([k, v]) => [k, String(v)]),
  );
  const userId = utilisateurCourant()?.id ?? '';
  const resultat = interroger(
    await fichesVisibles(userId),
    { filtres: filtresDepuisParams(sp), tri: triDepuisParams(sp) },
    Number(params.page) || 1,
    Number(params.limit) || 20,
  );
  return resultat as unknown as AgentsPage;
}

const CLE_STATS = 'stats-tableau-de-bord';

export const useAgentsStore = create<AgentsState>((set) => ({
  page: null,
  pageSource: 'serveur',
  stats: null,
  statsCopieDu: null,
  selected: null,
  selectedSource: 'serveur',
  ficheIndisponible: false,
  isLoading: false,

  fetchAgents: async (params = {}) => {
    const numero = ++derniereRequeteListe;
    set({ isLoading: true });
    const courante = () => numero === derniereRequeteListe;

    if (estEnLigne()) {
      try {
        const { data } = await api.get('/ascp', { params });
        if (courante()) set({ page: data, pageSource: 'serveur', isLoading: false });
        return;
      } catch (err) {
        if (!estErreurReseau(err)) {
          if (courante()) set({ isLoading: false });
          return;
        }
        // Réseau perdu en cours de route : on bascule sur la copie locale.
      }
    }
    const locale = await pageLocale(params);
    if (courante()) set({ page: locale, pageSource: 'local', isLoading: false });
  },

  fetchStats: async () => {
    try {
      const { data } = await api.get('/ascp/stats');
      set({ stats: data, statsCopieDu: null });
      await db.kv.put({ key: CLE_STATS, value: data, savedAt: Date.now() });
    } catch (err) {
      if (!estErreurReseau(err)) throw err;
      // Hors ligne : la dernière situation connue, signalée comme telle.
      const copie = await db.kv.get(CLE_STATS);
      if (copie) set({ stats: copie.value as AgentStats, statsCopieDu: copie.savedAt });
    }
  },

  fetchOne: async (id) => {
    set({ ficheIndisponible: false });
    const locale = await lireFiche(id);
    // Des modifications attendent leur envoi : c'est la copie locale, qui les
    // contient, qui fait foi, pas la version serveur qui les ignore encore.
    if (locale?._pending) {
      set({ selected: locale as unknown as Ascp, selectedSource: 'local' });
      return;
    }
    if (estEnLigne()) {
      try {
        const { data } = await api.get(`/ascp/${id}`);
        await db.ascp.put({ ...data, _pending: 0, _syncedAt: Date.now() });
        set({ selected: data, selectedSource: 'serveur' });
        return;
      } catch (err) {
        if (!estErreurReseau(err)) throw err;
      }
    }
    if (locale) set({ selected: locale as unknown as Ascp, selectedSource: 'local' });
    else set({ selected: null, ficheIndisponible: true });
  },

  createAgent: async (dto, options = {}) => {
    // Généré avant toute tentative : si la réponse se perd, le rejeu depuis la
    // file portera le même identifiant et le serveur ne créera pas de doublon.
    const clientRef = nouvelUuid();
    const corps = { ...dto, clientRef } as Record<string, unknown>;

    if (estEnLigne()) {
      try {
        if (options.photoLocalId) {
          const url = await televerserPhotoLocale(options.photoLocalId);
          if (url) corps.photoUrl = url;
        }
        const { data } = await api.post('/ascp', corps);
        return data;
      } catch (err) {
        if (!estErreurReseau(err)) throw err;
      }
    }
    const utilisateur = utilisateurCourant();
    if (!utilisateur) throw new Error('Session absente');
    const fiche = await enfilerCreation({
      userId: utilisateur.id, dto: corps, clientRef, photoLocalId: options.photoLocalId,
    });
    useSynchro.getState().bump();
    return { ...fiche, _queued: true } as unknown as Ascp;
  },

  updateAgent: async (id, dto, options = {}) => {
    const locale = await lireFiche(id);
    const utilisateur = utilisateurCourant();

    // Une fiche déjà en file (ou créée sur l'appareil) reste dans la file : y
    // envoyer une modification en direct la ferait dépasser l'opération en attente.
    if (!locale?._pending && estEnLigne()) {
      try {
        const corps = { ...dto } as Record<string, unknown>;
        if (options.photoLocalId) {
          const url = await televerserPhotoLocale(options.photoLocalId);
          if (url) corps.photoUrl = url;
        }
        // Version lue à l'ouverture du formulaire : si quelqu'un a modifié la
        // fiche entre-temps, le serveur refuse au lieu d'écraser (409).
        if (locale?.updatedAt) corps.baseUpdatedAt = locale.updatedAt;
        const { data } = await api.patch(`/ascp/${id}`, corps);
        return data;
      } catch (err) {
        if (!estErreurReseau(err)) throw err;
      }
    }
    if (!utilisateur) throw new Error('Session absente');
    if (!locale) throw new Error('Fiche indisponible hors ligne');
    await enfilerModification({
      userId: utilisateur.id, ficheId: id, dto: dto as Record<string, unknown>,
      photoLocalId: options.photoLocalId,
    });
    useSynchro.getState().bump();
    if (estEnLigne()) void synchroniser({ telecharger: false });
    return { id, _queued: true } as unknown as Ascp;
  },

  transiterAgent: async (id, action, motif) => {
    const { data } = await api.patch<Ascp>(`/ascp/${id}/${action}`, action === 'rejeter' ? { motif } : undefined);
    set((s) => ({
      selected:
        s.selected?.id === id
          ? {
              ...s.selected,
              statutValidation: data.statutValidation,
              valide: data.valide,
              motifRejet: data.motifRejet ?? null,
              updatedAt: data.updatedAt,
            }
          : s.selected,
    }));
    return data;
  },
}));
