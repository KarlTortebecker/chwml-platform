import { create } from 'zustand';
import { db, ecrirePhoto } from './db';
import {
  cleCourante,
  creerTrousseau,
  nouvelleCleDeDonnees,
  ouvrirTrousseau,
  poserCle,
  type Trousseau,
} from './chiffrement';

/**
 * Cycle de vie de la clé qui protège la copie locale (voir chiffrement.ts) : création à la première connexion,
 * déverrouillage par mot de passe après rechargement, cas d'un mot de passe changé depuis.
 */

export type EtatChiffrement = 'verrouille' | 'deverrouille' | 'ancien-mot-de-passe';

export const useChiffrement = create<{ etat: EtatChiffrement }>(() => ({
  etat: cleCourante() ? 'deverrouille' : 'verrouille',
}));

const etat = (e: EtatChiffrement) => useChiffrement.setState({ etat: e });
const cleStockage = (userId: string) => `chwml_trousseau:${userId}`;

function lireTrousseau(userId: string): Trousseau | null {
  try {
    return JSON.parse(localStorage.getItem(cleStockage(userId)) ?? 'null') as Trousseau | null;
  } catch {
    return null;
  }
}

/** Mot de passe saisi à la connexion, gardé en mémoire le temps de résoudre le cas « ancien mot de passe ». */
let motDePasseEnAttente: string | null = null;

async function chiffrerLignesEnClair(): Promise<void> {
  // Les lignes écrites avant le chiffrement n'ont pas de `_c` : les réécrire les chiffre.
  const fiches = await db.ascp.filter((f) => !f._verrouille && !f._u).toArray();
  if (fiches.length) await db.ascp.bulkPut(fiches);
  const ops = await db.outbox.filter((o) => !o._verrouille && !o._u).toArray();
  if (ops.length) await db.outbox.bulkPut(ops);
  const photos = await db.photos.filter((p) => !!p.blob).toArray();
  for (const p of photos) {
    await ecrirePhoto(p.id, p.blob as Blob, p.nom);
  }
}

async function poser(userId: string, dek: Uint8Array): Promise<void> {
  poserCle({ userId, dek });
  await chiffrerLignesEnClair();
  etat('deverrouille');
  // Les saisies en attente ont pu attendre le déverrouillage.
  void import('./sync').then((m) => m.synchroniser());
}

async function nouveauTrousseau(userId: string, motDePasse: string, iter?: number): Promise<void> {
  const dek = nouvelleCleDeDonnees();
  localStorage.setItem(cleStockage(userId), JSON.stringify(await creerTrousseau(motDePasse, dek, iter)));
  await poser(userId, dek);
}

/** Saisies jamais envoyées de cet utilisateur : seules données qu'on ne peut pas se permettre de perdre. */
const aDesSaisiesEnAttente = async (userId: string) =>
  (await db.outbox.where('userId').equals(userId).count()) > 0;

async function oublierDonneesLocales(userId: string): Promise<void> {
  const ops = await db.outbox.where('userId').equals(userId).toArray();
  const photos = ops.map((o) => o.photoLocalId).filter((p): p is string => !!p);
  await db.transaction('rw', db.ascp, db.outbox, db.photos, async () => {
    await db.ascp.bulkDelete(await db.ascp.filter((f) => f._u === userId).primaryKeys());
    await db.outbox.where('userId').equals(userId).delete();
    await db.photos.bulkDelete(photos);
  });
}

/** À la connexion (le mot de passe vient d'être saisi et accepté par le serveur). */
export async function ouvrirALaConnexion(userId: string, motDePasse: string, iter?: number): Promise<void> {
  const trousseau = lireTrousseau(userId);
  if (!trousseau) return nouveauTrousseau(userId, motDePasse, iter);
  const dek = await ouvrirTrousseau(trousseau, motDePasse);
  if (dek) return poser(userId, dek);
  // Le mot de passe a changé depuis la dernière ouverture : la copie locale reste protégée par l'ancien.
  if (await aDesSaisiesEnAttente(userId)) {
    motDePasseEnAttente = motDePasse;
    poserCle(null);
    return etat('ancien-mot-de-passe');
  }
  await oublierDonneesLocales(userId);
  return nouveauTrousseau(userId, motDePasse, iter);
}

/** Après un rechargement : redemande le mot de passe. `sans-trousseau` : session antérieure au chiffrement. */
export async function deverrouiller(
  userId: string,
  motDePasse: string,
): Promise<'ok' | 'incorrect' | 'sans-trousseau'> {
  const trousseau = lireTrousseau(userId);
  if (!trousseau) return 'sans-trousseau';
  const dek = await ouvrirTrousseau(trousseau, motDePasse);
  if (!dek) return 'incorrect';
  await poser(userId, dek);
  return 'ok';
}

/** Mot de passe changé avec des saisies en attente : l'ancien ouvre la copie, qui passe sous le mot de passe actuel. */
export async function ouvrirAvecAncienMotDePasse(userId: string, ancien: string): Promise<boolean> {
  const trousseau = lireTrousseau(userId);
  const dek = trousseau ? await ouvrirTrousseau(trousseau, ancien) : null;
  if (!dek || !motDePasseEnAttente) return false;
  localStorage.setItem(cleStockage(userId), JSON.stringify(await creerTrousseau(motDePasseEnAttente, dek)));
  motDePasseEnAttente = null;
  await poser(userId, dek);
  return true;
}

/** Renonce aux saisies protégées par l'ancien mot de passe (perte assumée par l'utilisateur). */
export async function abandonnerDonneesLocales(userId: string): Promise<void> {
  const motDePasse = motDePasseEnAttente;
  if (!motDePasse) return;
  motDePasseEnAttente = null;
  await oublierDonneesLocales(userId);
  await nouveauTrousseau(userId, motDePasse);
}

/** Après un changement de mot de passe : la clé de données ne change pas, son enveloppe oui. */
export async function suivreChangementDeMotDePasse(userId: string, nouveau: string): Promise<void> {
  const cle = cleCourante();
  if (cle?.userId === userId) {
    localStorage.setItem(cleStockage(userId), JSON.stringify(await creerTrousseau(nouveau, cle.dek)));
  } else if (motDePasseEnAttente) {
    motDePasseEnAttente = nouveau;
  }
}

/** À la déconnexion : la clé disparaît, le trousseau reste pour rouvrir les saisies en attente. */
export function verrouiller(): void {
  poserCle(null);
  motDePasseEnAttente = null;
  etat('verrouille');
}
