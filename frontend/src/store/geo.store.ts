import { create } from 'zustand';
import { api } from '../lib/api';
import { db } from '../offline/db';
import { estErreurReseau } from '../offline/connectivity';
import { enregistrerLocalites, localitesLocales } from '../offline/referentiels';

/** Niveaux de la pyramide administrative/sanitaire (§9 section II, champs 22-27). */
export const NIVEAUX_LOCALITE = [
  'REGION',
  'DEPARTEMENT',
  'DISTRICT',
  'ARRONDISSEMENT',
  // Réunion du 09/10/2026 : placée avant l'aire de santé pour que la feuille de la
  // cascade (dernier niveau renseigné) reste, quand il y en a une, celle de la branche sanitaire.
  'COMMUNE',
  'AIRE_DE_SANTE',
  'QUARTIER',
] as const;

export type TypeLocalite = (typeof NIVEAUX_LOCALITE)[number];

export const LIBELLE_NIVEAU: Record<TypeLocalite, string> = {
  REGION: 'Région',
  DEPARTEMENT: 'Département',
  DISTRICT: 'District de santé',
  ARRONDISSEMENT: 'Arrondissement',
  COMMUNE: 'Commune',
  AIRE_DE_SANTE: 'Aire de santé',
  QUARTIER: 'Quartier / village',
};

/**
 * Niveau dont dépend chaque select de la cascade.
 *
 * Le découpage n'est pas une chaîne unique : la branche administrative
 * (département → arrondissement) et la branche sanitaire (district → aire de
 * santé) partent toutes deux de la région, comme le décrit `hierarchie.ts`
 * côté backend. Enchaîner les six niveaux à la suite ferait chercher les
 * arrondissements sous un district de santé, où il n'y en a jamais.
 */
export const PARENT_DU_NIVEAU: Record<TypeLocalite, TypeLocalite | null> = {
  REGION: null,
  DEPARTEMENT: 'REGION',
  ARRONDISSEMENT: 'DEPARTEMENT',
  // Les districts de santé du référentiel (shapefile de la DOSTS) sont rattachés à leur région.
  DISTRICT: 'REGION',
  // Une commune dépend d'un arrondissement ; sans arrondissement choisi, d'un département
  // (voir `parentCommune` dans LocalisationCascade).
  COMMUNE: 'ARRONDISSEMENT',
  AIRE_DE_SANTE: 'DISTRICT',
  QUARTIER: 'ARRONDISSEMENT',
};

/**
 * Niveaux qu'on peut créer sous un type donné — l'inverse de
 * `PARENTS_AUTORISES` côté backend (`hierarchie.ts`), source de vérité.
 *
 * Un département ouvre les deux branches : arrondissement (administrative) et
 * district de santé (sanitaire). Sous un district, seules des aires de santé ;
 * un arrondissement n'y a pas sa place.
 */
export const ENFANTS_DU_NIVEAU: Record<TypeLocalite, TypeLocalite[]> = {
  REGION: ['DEPARTEMENT', 'DISTRICT'],
  DEPARTEMENT: ['ARRONDISSEMENT', 'COMMUNE', 'DISTRICT'],
  ARRONDISSEMENT: ['COMMUNE', 'QUARTIER'],
  COMMUNE: ['QUARTIER'],
  DISTRICT: ['AIRE_DE_SANTE'],
  AIRE_DE_SANTE: ['QUARTIER'],
  QUARTIER: [],
};

/** Article indéfini, pour des libellés corrects (« un district », « une aire »). */
export const ARTICLE_NIVEAU: Record<TypeLocalite, string> = {
  REGION: 'une',
  DEPARTEMENT: 'un',
  ARRONDISSEMENT: 'un',
  COMMUNE: 'une',
  DISTRICT: 'un',
  AIRE_DE_SANTE: 'une',
  QUARTIER: 'un',
};

export interface Localite {
  id: string;
  nom: string;
  type: TypeLocalite;
  codeSource: string | null;
  parentId: string | null;
  parent?: Localite | null;
  cheminHierarchique: string | null;
  validiteDebut: string | null;
  validiteFin: string | null;
}

export interface StructureSanitaire {
  id: string;
  nom: string;
  codeMfl: string | null;
  niveau: string | null;
  categorie: 'PUBLIC' | 'PRIVEE' | null;
  statut: string | null;
  localiteId: string | null;
  localite?: Localite | null;
  validiteFin: string | null;
}

export interface PageLocalites {
  data: Localite[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface NomsAdresse {
  region?: string | null;
  departement?: string | null;
  district?: string | null;
  arrondissement?: string | null;
  commune?: string | null;
  aireSante?: string | null;
}

/** Comparaison tolérante : les libellés de la fiche et du référentiel viennent de sources distinctes. */
const normaliser = (texte?: string | null) =>
  (texte ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\s-]+/g, ' ')
    .trim();

/** Clé de cache : racine pour les régions, sinon l'identifiant du parent. */
const cleCache = (type: TypeLocalite, parentId?: string | null) =>
  `${type}::${parentId ?? 'RACINE'}`;

interface GeoState {
  /** Options déjà chargées, indexées par niveau+parent — évite de rejouer la même requête à chaque rendu. */
  cache: Record<string, Localite[]>;
  chargements: Record<string, boolean>;
  /** Niveaux servis par la copie locale faute de réseau : à recharger dès que le serveur répond. */
  provisoires: Record<string, boolean>;
  chargerNiveau: (type: TypeLocalite, parentId?: string | null) => Promise<Localite[]>;
  optionsDe: (type: TypeLocalite, parentId?: string | null) => Localite[];
  estEnChargement: (type: TypeLocalite, parentId?: string | null) => boolean;
  /**
   * Reconstitue la chaîne d'ancêtres d'une localité (région → … → feuille) à
   * partir de son chemin matérialisé, pour pré-remplir les selects en cascade
   * en mode édition.
   */
  chargerChaine: (localiteId: string) => Promise<Localite[]>;
  /**
   * Idem à partir des libellés portés par la fiche (`adresse.region`,
   * `.departement`…) : les fiches importées ou saisies sans identifiant de
   * localité n'ont que ces noms. Chaque niveau est retrouvé sous celui dont il
   * dépend ; la chaîne s'arrête au premier niveau introuvable.
   */
  chargerChaineParNoms: (noms: NomsAdresse) => Promise<Localite[]>;
  viderCache: () => void;
}

export const useGeoStore = create<GeoState>((set, get) => ({
  cache: {},
  chargements: {},
  provisoires: {},

  optionsDe: (type, parentId) => get().cache[cleCache(type, parentId)] ?? [],

  estEnChargement: (type, parentId) =>
    get().chargements[cleCache(type, parentId)] ?? false,

  chargerNiveau: async (type, parentId) => {
    const cle = cleCache(type, parentId);
    const dejaCharge = get().cache[cle];
    if (dejaCharge && !get().provisoires[cle]) return dejaCharge;

    // Un niveau non racine sans parent sélectionné n'a rien à charger.
    if (type !== 'REGION' && !parentId) return [];

    set((s) => ({ chargements: { ...s.chargements, [cle]: true } }));
    try {
      const { data } = await api.get<PageLocalites>('/geographie/localites', {
        params: { type, parentId: parentId ?? undefined, limit: 500 },
      });
      // Chaque lecture réussie enrichit la copie locale : ce qu'on a parcouru
      // une fois en ligne reste sélectionnable sans connexion.
      await enregistrerLocalites(data.data as never);
      set((s) => ({
        cache: { ...s.cache, [cle]: data.data },
        chargements: { ...s.chargements, [cle]: false },
        provisoires: { ...s.provisoires, [cle]: false },
      }));
      return data.data;
    } catch (err) {
      // Hors ligne : la copie locale. Référentiel vide ou API en erreur : pas
      // d'erreur bloquante, le select reste simplement vide.
      const locales = estErreurReseau(err)
        ? ((await localitesLocales(type, parentId)) as unknown as Localite[])
        : [];
      const horsLigne = estErreurReseau(err);
      set((s) => ({
        // Les selects lisent le cache : la copie locale doit y figurer, sinon
        // la saisie hors ligne n'offre aucune localité. Marquée provisoire, elle
        // est rechargée depuis le serveur à la prochaine ouverture en ligne.
        cache:
          horsLigne && !locales.length
            ? s.cache
            : { ...s.cache, [cle]: horsLigne ? locales : [] },
        chargements: { ...s.chargements, [cle]: false },
        provisoires: { ...s.provisoires, [cle]: horsLigne && locales.length > 0 },
      }));
      return locales;
    }
  },

  chargerChaine: async (localiteId) => {
    try {
      const { data: feuille } = await api.get<Localite>(
        `/geographie/localites/${localiteId}`,
      );
      const ids = (feuille.cheminHierarchique ?? feuille.id).split('.');
      const chaine: Localite[] = [];
      for (const id of ids) {
        if (id === feuille.id) {
          chaine.push(feuille);
          continue;
        }
        const { data } = await api.get<Localite>(`/geographie/localites/${id}`);
        chaine.push(data);
      }
      return chaine;
    } catch (err) {
      if (!estErreurReseau(err)) return [];
      // Hors ligne : on remonte la hiérarchie depuis la copie locale.
      const feuille = await db.localites.get(localiteId);
      if (!feuille) return [];
      const ids = String(feuille.cheminHierarchique ?? feuille.id).split('.');
      const locales = await db.localites.bulkGet(ids);
      return locales.filter((l): l is NonNullable<typeof l> => !!l) as unknown as Localite[];
    }
  },

  chargerChaineParNoms: async (noms) => {
    const niveaux: [TypeLocalite, string | null | undefined][] = [
      ['REGION', noms.region],
      ['DEPARTEMENT', noms.departement],
      ['DISTRICT', noms.district],
      ['ARRONDISSEMENT', noms.arrondissement],
      ['COMMUNE', noms.commune],
      ['AIRE_DE_SANTE', noms.aireSante],
    ];
    const trouvees: Partial<Record<TypeLocalite, Localite>> = {};
    for (const [type, nom] of niveaux) {
      if (!nom) continue;
      // Une commune sans arrondissement dépend directement du département.
      const typeParent =
        type === 'COMMUNE' && !trouvees.ARRONDISSEMENT ? 'DEPARTEMENT' : PARENT_DU_NIVEAU[type];
      const parent = typeParent ? trouvees[typeParent] : null;
      if (typeParent && !parent) continue;
      const options = await get().chargerNiveau(type, parent?.id);
      const loc = options.find((o) => normaliser(o.nom) === normaliser(nom));
      if (loc) trouvees[type] = loc;
    }
    return Object.values(trouvees);
  },

  viderCache: () => set({ cache: {}, chargements: {}, provisoires: {} }),
}));
