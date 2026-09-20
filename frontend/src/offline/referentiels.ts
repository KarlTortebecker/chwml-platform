import { db, ecrireKv, lireKv, type LocaliteLocale } from './db';
import type { Referentiels } from './merge';
import { estErreurReseau } from './connectivity';

/**
 * Référentiels nécessaires à la saisie (modules de formation, ressources,
 * structures, géographie). Le formulaire les lit en priorité sur le serveur et
 * retombe sur la copie locale quand il est injoignable ; chaque lecture réussie
 * rafraîchit la copie, si bien que ce qu'on a consulté une fois en ligne reste
 * disponible sans connexion.
 */

/** Réseau d'abord ; en cas d'échec de connexion, dernière copie connue. Sans copie, l'erreur remonte. */
export async function avecRepliLocal<T>(cle: string, requete: () => Promise<T>): Promise<T> {
  try {
    const valeur = await requete();
    await ecrireKv(cle, valeur);
    return valeur;
  } catch (err) {
    if (!estErreurReseau(err)) throw err;
    const local = await lireKv<T>(cle);
    if (local) return local.value;
    throw err;
  }
}

export const CLE_MODULES = 'ref:modules-formation';
export const CLE_RESSOURCES = 'ref:ressources';
export const CLE_STRUCTURES = 'ref:structures';

/** Index par id, pour restituer les libellés d'une saisie superposée à une fiche hors ligne. */
export async function lireReferentielsLocaux(): Promise<Referentiels> {
  const [modules, ressources] = await Promise.all([
    lireKv<Record<string, unknown>[]>(CLE_MODULES),
    lireKv<Record<string, unknown>[]>(CLE_RESSOURCES),
  ]);
  const indexer = (liste?: Record<string, unknown>[]) =>
    new Map((liste ?? []).map((x) => [String(x.id), x]));
  return { modules: indexer(modules?.value), ressources: indexer(ressources?.value) };
}

export async function enregistrerLocalites(liste: LocaliteLocale[]): Promise<void> {
  if (liste.length) await db.localites.bulkPut(liste);
}

/** Enfants directs d'un parent (ou régions si `parentId` est nul), depuis la copie locale. */
export async function localitesLocales(type: string, parentId?: string | null): Promise<LocaliteLocale[]> {
  const parType = await db.localites.where('type').equals(type).toArray();
  return parType
    .filter((l) => (parentId ? l.parentId === parentId : true))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
}
