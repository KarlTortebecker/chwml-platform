import Dexie, { type Table } from 'dexie';

/**
 * Base locale (IndexedDB) du mode hors ligne.
 *
 * Elle porte quatre choses : la copie locale des fiches ASCp (`ascp`), la file
 * des opérations à rejouer sur le serveur (`outbox`), les photos en attente
 * d'envoi (`photos`), et les référentiels (géographie dans `localites`,
 * le reste dans `kv`).
 */

/**
 * Fiche ASCp telle que renvoyée par `GET /ascp/:id` (avec ses collections),
 * plus des marqueurs locaux préfixés `_` qui ne partent jamais vers l'API.
 */
export interface FicheLocale {
  id: string;
  /** Renseigné pour une fiche créée sur l'appareil ; sert d'`id` tant qu'elle n'est pas synchronisée. */
  clientRef?: string | null;
  nomComplet?: string;
  /** Version serveur (ISO) : base de la détection de conflit. */
  updatedAt?: string;
  fusionneVersId?: string | null;
  /** 1 tant qu'une opération de la file concerne cette fiche. */
  _pending?: 0 | 1;
  /** Propriétaire des modifications en attente (un poste peut être partagé). */
  _userId?: string;
  /** Instantané serveur au moment où l'appareil a commencé à modifier — base du merge à 3 voies. */
  _base?: Record<string, unknown> | null;
  _syncedAt?: number;
  [cle: string]: unknown;
}

export type TypeOperation = 'CREATE' | 'UPDATE';

/**
 * - `pending`  : à envoyer (ou à renvoyer).
 * - `error`    : refusée par le serveur (validation, doublon de CNI…) ; à corriger ou abandonner.
 * - `conflict` : la fiche a changé sur le serveur ; l'agent doit arbitrer.
 */
export type StatutOperation = 'pending' | 'error' | 'conflict';

export interface ConflitChamp {
  champ: string;
  base: unknown;
  mien: unknown;
  serveur: unknown;
  /** Une collection entière (catégories, activités…) est arbitrée d'un bloc. */
  collection?: boolean;
}

export interface Operation {
  id: string;
  userId: string;
  type: TypeOperation;
  /** Fiche visée : `clientRef` tant que la création n'est pas partie, id serveur ensuite. */
  ascpId: string;
  clientRef?: string;
  /** Corps du POST/PATCH tel que construit par le formulaire. */
  payload: Record<string, unknown>;
  /** `updatedAt` serveur de la fiche quand la modification a démarré (UPDATE). */
  baseUpdatedAt?: string;
  /** Instantané serveur correspondant, pour le merge à 3 voies. */
  baseSnapshot?: Record<string, unknown> | null;
  photoLocalId?: string;
  statut: StatutOperation;
  erreur?: string;
  conflit?: { serveur: Record<string, unknown>; champs: ConflitChamp[] };
  tentatives: number;
  creeLe: number;
  majLe: number;
}

export interface PhotoLocale {
  id: string;
  blob: Blob;
  nom: string;
}

export interface EntreeKv {
  key: string;
  value: unknown;
  savedAt: number;
}

export interface LocaliteLocale {
  id: string;
  nom: string;
  type: string;
  parentId: string | null;
  [cle: string]: unknown;
}

class BaseHorsLigne extends Dexie {
  ascp!: Table<FicheLocale, string>;
  outbox!: Table<Operation, string>;
  photos!: Table<PhotoLocale, string>;
  kv!: Table<EntreeKv, string>;
  localites!: Table<LocaliteLocale, string>;

  constructor(nom = 'chwml-offline') {
    super(nom);
    this.version(1).stores({
      ascp: 'id, clientRef, _pending',
      outbox: 'id, ascpId, userId, statut, creeLe',
      photos: 'id',
      kv: 'key',
      localites: 'id, type, parentId',
    });
  }
}

export const db = new BaseHorsLigne();

export async function lireKv<T>(cle: string): Promise<{ value: T; savedAt: number } | undefined> {
  const e = await db.kv.get(cle);
  return e ? { value: e.value as T, savedAt: e.savedAt } : undefined;
}

export async function ecrireKv(cle: string, value: unknown): Promise<void> {
  await db.kv.put({ key: cle, value, savedAt: Date.now() });
}

/**
 * Efface la copie locale des fiches que personne n'a modifiées, et les
 * curseurs de téléchargement. Les saisies en attente (`_pending`) et la file
 * restent : elles appartiennent à un agent qui doit pouvoir les envoyer.
 * Appelée à la déconnexion et quand un autre agent se connecte sur l'appareil —
 * les données personnelles des ASCp ne doivent pas rester lisibles pour lui.
 */
/**
 * Opérations en cours d'envoi. Une saisie faite pendant l'envoi ne doit pas
 * être cumulée dans l'opération qui part : elle serait supprimée avec elle à la
 * fin de l'envoi, et la saisie perdue. Elle fait l'objet d'une opération à part.
 */
export const operationsEnVol = new Set<string>();

export async function purgerCopieLocale(): Promise<void> {
  await db.transaction('rw', db.ascp, db.kv, async () => {
    const aSupprimer = await db.ascp.filter((f) => !f._pending).primaryKeys();
    await db.ascp.bulkDelete(aSupprimer);
    const cles = await db.kv.filter((e) => e.key.startsWith('curseur:') || e.key === 'zone-travail').primaryKeys();
    await db.kv.bulkDelete(cles);
  });
}
