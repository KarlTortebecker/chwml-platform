import { db, operationsEnVol, type FicheLocale, type Operation } from './db';
import { cumulerCorps, sansMasque, superposer } from './merge';
import { lireReferentielsLocaux } from './referentiels';
import { useLive } from './useLive';

/**
 * Copie locale des fiches et file des opérations à rejouer.
 *
 * Toute saisie faite sans connexion passe par ici : la fiche locale est mise à
 * jour tout de suite (l'agent voit son travail), et une opération est mise en
 * file pour le serveur. `_pending` marque les fiches concernées.
 */

/** UUID v4. `crypto.randomUUID` n'existe qu'en contexte sécurisé (HTTPS/localhost), or l'application peut être servie en HTTP sur un réseau local. */
export function nouvelUuid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const o = crypto.getRandomValues(new Uint8Array(16));
  o[6] = (o[6] & 0x0f) | 0x40;
  o[8] = (o[8] & 0x3f) | 0x80;
  const h = [...o].map((b) => b.toString(16).padStart(2, '0'));
  return `${h.slice(0, 4).join('')}-${h.slice(4, 6).join('')}-${h.slice(6, 8).join('')}-${h.slice(8, 10).join('')}-${h.slice(10).join('')}`;
}

/** La fiche sans les marqueurs locaux : ce que le serveur connaît. */
export function instantane(fiche: FicheLocale): Record<string, unknown> {
  const propre = Object.fromEntries(Object.entries(fiche).filter(([k]) => !k.startsWith('_')));
  return structuredClone(propre);
}

/** Par identifiant, ou par `clientRef` (une fiche créée hors ligne garde son ancienne adresse `/agents/<clientRef>`). */
export async function lireFiche(id: string): Promise<FicheLocale | undefined> {
  return (await db.ascp.get(id)) ?? (await db.ascp.where('clientRef').equals(id).first());
}

/** Fiches que l'utilisateur courant a le droit de voir : la copie serveur, et ses propres saisies en attente. */
export async function fichesVisibles(userId: string): Promise<FicheLocale[]> {
  const toutes = await db.ascp.toArray();
  return toutes.filter((f) => !f._pending || f._userId === userId);
}

export async function operationsDe(userId: string): Promise<Operation[]> {
  return db.outbox.where('userId').equals(userId).sortBy('creeLe');
}

export async function compterEnAttente(userId: string): Promise<number> {
  return db.outbox.where('userId').equals(userId).count();
}

function baseDeFicheVide(clientRef: string): FicheLocale {
  return {
    id: clientRef,
    clientRef,
    codeAscp: null,
    statutFonctionnel: 'ACTIF',
    valide: false,
    createdAt: new Date().toISOString(),
    adresse: {},
    backgroundProfessionnel: {},
    categories: [],
    parcoursFormation: null,
    activites: [],
    supervisions: [],
    contrats: [],
    difficultes: [],
    dotations: [],
    besoinsRenforcement: [],
    zonesIntervention: [],
  };
}

export async function enfilerCreation(args: {
  userId: string;
  dto: Record<string, unknown>;
  clientRef: string;
  photoLocalId?: string;
}): Promise<FicheLocale> {
  const { userId, dto, clientRef, photoLocalId } = args;
  const refs = await lireReferentielsLocaux();
  const fiche: FicheLocale = {
    ...(superposer(baseDeFicheVide(clientRef), dto, refs) as FicheLocale),
    _pending: 1,
    _userId: userId,
    _base: null,
  };
  const maintenant = Date.now();
  await db.transaction('rw', db.ascp, db.outbox, async () => {
    await db.ascp.put(fiche);
    await db.outbox.add({
      id: nouvelUuid(),
      userId,
      type: 'CREATE',
      ascpId: clientRef,
      clientRef,
      payload: sansMasque(dto),
      photoLocalId,
      statut: 'pending',
      tentatives: 0,
      creeLe: maintenant,
      majLe: maintenant,
    });
  });
  return fiche;
}

/**
 * Modification d'une fiche existante. Plusieurs modifications successives de la
 * même fiche se cumulent dans une seule opération (la dernière valeur de
 * chaque champ l'emporte), ce qui garde la file courte et l'ordre trivial.
 */
export async function enfilerModification(args: {
  userId: string;
  ficheId: string;
  dto: Record<string, unknown>;
  photoLocalId?: string;
}): Promise<FicheLocale> {
  const { userId, dto, photoLocalId } = args;
  const existante = await lireFiche(args.ficheId);
  if (!existante) throw new Error('Fiche introuvable dans la copie locale');
  const refs = await lireReferentielsLocaux();
  const corps = sansMasque(dto);
  const maintenant = Date.now();
  const base = existante._base ?? instantane(existante);

  // Fiche validée : le serveur transformera la modification en demande
  // d'examen (§10), il n'y a rien à afficher comme appliqué en attendant.
  const miseAJour: FicheLocale = existante.valide
    ? { ...existante }
    : (superposer(instantane(existante), corps, refs) as FicheLocale);
  const fiche: FicheLocale = {
    ...miseAJour,
    _syncedAt: existante._syncedAt,
    _pending: 1,
    _userId: userId,
    _base: base,
  };

  await db.transaction('rw', db.ascp, db.outbox, async () => {
    const enAttente = (await db.outbox.where('ascpId').equals(existante.id).toArray()).filter(
      (o) => o.userId === userId && !operationsEnVol.has(o.id),
    );
    const cible = enAttente.sort((a, b) => b.creeLe - a.creeLe)[0];
    if (cible) {
      await db.outbox.put({
        ...cible,
        payload: cumulerCorps(cible.payload, corps),
        photoLocalId: photoLocalId ?? cible.photoLocalId,
        // L'agent a repris sa saisie : on repart d'une opération propre.
        statut: 'pending',
        erreur: undefined,
        conflit: undefined,
        majLe: maintenant,
      });
    } else {
      await db.outbox.add({
        id: nouvelUuid(),
        userId,
        type: 'UPDATE',
        ascpId: existante.id,
        payload: corps,
        baseUpdatedAt: existante.updatedAt,
        baseSnapshot: base,
        photoLocalId,
        statut: 'pending',
        tentatives: 0,
        creeLe: maintenant,
        majLe: maintenant,
      });
    }
    await db.ascp.put(fiche);
  });
  return fiche;
}

/** Renonce à une opération : la fiche locale retrouve son état serveur (ou disparaît s'il s'agit d'une création). */
export async function abandonnerOperation(opId: string): Promise<void> {
  await db.transaction('rw', db.ascp, db.outbox, db.photos, async () => {
    const op = await db.outbox.get(opId);
    if (!op) return;
    if (op.photoLocalId) await db.photos.delete(op.photoLocalId);
    await db.outbox.delete(opId);

    const fiche = await lireFiche(op.ascpId);
    if (!fiche) return;
    if (op.type === 'CREATE') {
      await db.ascp.delete(fiche.id);
      return;
    }
    const autres = await db.outbox.where('ascpId').equals(op.ascpId).count();
    if (autres === 0 && op.baseSnapshot) {
      await db.ascp.put({ ...(op.baseSnapshot as FicheLocale), _pending: 0, _syncedAt: fiche._syncedAt });
    }
  });
}

export function useOperations(userId: string | undefined): Operation[] {
  return useLive(() => (userId ? operationsDe(userId) : []), [userId], []);
}
