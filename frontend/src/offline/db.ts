import Dexie, { type DBCore, type DBCoreTable, type Table } from 'dexie';
import {
  chiffrerJson,
  chiffrerOctets,
  cleCourante,
  dechiffrerJson,
  dechiffrerOctets,
} from './chiffrement';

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
  /** Marqueurs du chiffrement (voir plus bas) : propriétaire de la clé, et ligne illisible pour l'utilisateur connecté. */
  _u?: string;
  _verrouille?: boolean;
}

export interface PhotoLocale {
  id: string;
  nom: string;
  type?: string;
  /** Photo chiffrée (nonce + contenu). Les photos antérieures au chiffrement gardent leur `blob` en clair. */
  _c?: Uint8Array;
  blob?: Blob;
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

/**
 * Champs laissés en clair dans chaque table : ceux que Dexie indexe ou que le code lit sans déchiffrer. Tout le reste
 * (nom, téléphone, adresse, saisies en attente…) part dans `_c`, chiffré avec la clé de l'utilisateur connecté.
 */
const EN_CLAIR: Record<string, readonly string[]> = {
  ascp: ['id', 'clientRef', '_pending', '_userId'],
  outbox: [
    'id', 'ascpId', 'userId', 'type', 'statut', 'creeLe', 'majLe',
    'tentatives', 'clientRef', 'photoLocalId', 'baseUpdatedAt',
  ],
};

type Ligne = Record<string, unknown>;

const partieClaire = (table: string, v: Ligne): Ligne =>
  Object.fromEntries(Object.entries(v).filter(([c]) => EN_CLAIR[table].includes(c)));

/** Ligne telle qu'elle est écrite : jamais de donnée personnelle en clair, jamais d'écriture sans clé. */
function proteger(table: string, v: Ligne): Ligne {
  // Ligne d'un autre utilisateur de l'appareil, illisible pour celui-ci : seuls ses champs en clair peuvent changer.
  if (v._verrouille) return { ...partieClaire(table, v), _c: v._c, _u: v._u };
  const cle = cleCourante();
  if (!cle) throw new Error('Données hors ligne verrouillées : mot de passe requis');
  const secret = Object.fromEntries(
    Object.entries(v).filter(([c]) => !EN_CLAIR[table].includes(c) && c !== '_c' && c !== '_u'),
  );
  return { ...partieClaire(table, v), _u: cle.userId, _c: chiffrerJson(cle.dek, secret) };
}

/** Ligne telle que le code la voit. Une ligne antérieure au chiffrement (sans `_c`) passe telle quelle. */
function revoir(table: string, v: Ligne | undefined): Ligne | undefined {
  if (!v || !v._c) return v;
  const cle = cleCourante();
  if (cle && v._u === cle.userId) {
    try {
      const { _c, _u, ...clair } = v;
      return { ...clair, ...dechiffrerJson(cle.dek, _c as Uint8Array) };
    } catch {
      /* clé qui ne convient pas : traitée comme une ligne verrouillée */
    }
  }
  return { ...partieClaire(table, v), _verrouille: true, _c: v._c, _u: v._u };
}

/** Chiffre et déchiffre au passage de chaque table, sans que le reste du code s'en occupe. */
function ajouterChiffrement(base: Dexie): void {
  base.use({
    stack: 'dbcore',
    name: 'chiffrement',
    create: (aval: DBCore): DBCore => ({
      ...aval,
      table(nom: string): DBCoreTable {
        const t = aval.table(nom);
        if (!EN_CLAIR[nom]) return t;
        const voir = (v: unknown) => revoir(nom, v as Ligne | undefined);
        return {
          ...t,
          mutate: (req) =>
            req.type === 'add' || req.type === 'put'
              ? t.mutate({ ...req, values: req.values.map((v) => proteger(nom, v as Ligne)) })
              : t.mutate(req),
          get: (req) => t.get(req).then(voir),
          getMany: (req) => t.getMany(req).then((rs) => rs.map(voir)),
          query: (req) =>
            t.query(req).then((res) =>
              req.values === false ? res : { ...res, result: res.result.map(voir) },
            ),
          openCursor: (req) =>
            t.openCursor(req).then((curseur) =>
              !curseur || req.values === false
                ? curseur
                : new Proxy(curseur, {
                    get: (cible, prop) =>
                      prop === 'value'
                        ? voir(cible.value)
                        : typeof cible[prop as keyof typeof cible] === 'function'
                          ? (cible[prop as keyof typeof cible] as () => unknown).bind(cible)
                          : cible[prop as keyof typeof cible],
                  }),
            ),
        };
      },
    }),
  });
}

export const db = new BaseHorsLigne();
ajouterChiffrement(db);

/** Garde une photo en attente d'envoi, chiffrée. */
export async function ecrirePhoto(id: string, blob: Blob, nom: string): Promise<void> {
  const cle = cleCourante();
  if (!cle) throw new Error('Données hors ligne verrouillées : mot de passe requis');
  const octets = new Uint8Array(await blob.arrayBuffer());
  await db.photos.put({ id, nom, type: blob.type, _c: chiffrerOctets(cle.dek, octets) });
}

export async function lirePhoto(id: string): Promise<{ blob: Blob; nom: string } | undefined> {
  const p = await db.photos.get(id);
  if (!p) return undefined;
  if (p.blob) return { blob: p.blob, nom: p.nom };
  const cle = cleCourante();
  if (!cle || !p._c) return undefined;
  return { blob: new Blob([dechiffrerOctets(cle.dek, p._c) as BlobPart], { type: p.type }), nom: p.nom };
}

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
    const cles = await db.kv.filter((e) => e.key.startsWith('curseur:') || e.key === 'zone-travail' || e.key === 'stats-tableau-de-bord').primaryKeys();
    await db.kv.bulkDelete(cles);
  });
}
