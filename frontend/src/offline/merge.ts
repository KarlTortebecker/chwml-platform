import type { ConflitChamp } from './db';

/**
 * Fusion à trois voies d'une modification faite hors ligne.
 *
 * `base`   : la fiche telle que l'appareil l'avait au début de la modification.
 * `mien`   : ce que le formulaire a produit (corps du PATCH).
 * `serveur`: la fiche actuelle sur le serveur.
 *
 * Pour chaque champ : si je n'y ai pas touché, je n'envoie rien (le formulaire
 * renvoie aussi les valeurs périmées qu'il avait chargées, les pousser
 * écraserait le travail d'un autre agent) ; si seul moi l'ai changé, je
 * l'envoie ; si les deux ont changé et diffèrent, c'est un conflit à arbitrer.
 */

export const MASQUE = '••••••';

/** Clés du formulaire qui ne sont pas des attributs de la fiche. */
const CLES_HORS_FICHE = ['motif', 'dateValiditeTemporelle', 'baseUpdatedAt', 'clientRef'];

/** Objets intégrés : comparés champ par champ, envoyés partiellement. */
const EMBARQUES = ['adresse', 'backgroundProfessionnel'];

/** Champs dont la forme diffère entre le formulaire ({lat,lng}) et la fiche (GeoJSON) : non comparables. */
const OPAQUES = new Set(['adresse.geolocalisationDomicile', 'backgroundProfessionnel.geolocalisationTravail']);

/**
 * Collections : clé du corps du PATCH -> clé de la fiche détail. Elles sont
 * remplacées en bloc côté serveur, donc arbitrées en bloc.
 */
export const COLLECTIONS: Record<string, string> = {
  categories: 'categories',
  parcoursFormation: 'parcoursFormation',
  activites: 'activites',
  supervision: 'supervisions',
  contrat: 'contrats',
  difficultes: 'difficultes',
  dotations: 'dotations',
  besoinsRenforcementModuleIds: 'besoinsRenforcement',
  zonesInterventionLocaliteIds: 'zonesIntervention',
};

/** Vide, null et absent sont la même chose pour le formulaire comme pour la base. */
function normaliserValeur(v: unknown): unknown {
  if (v === undefined || v === null || v === '') return null;
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) return v.slice(0, 10);
  if (typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v)) && /^-?\d+(\.\d+)?$/.test(v)) {
    return Number(v);
  }
  return v;
}

/** Identifiants techniques et horodatages qui changent à chaque réécriture d'une collection. */
const CLES_VOLATILES = new Set(['id', 'ascpId', 'createdAt', 'updatedAt']);

function canonique(v: unknown): unknown {
  if (Array.isArray(v)) {
    return v.map(canonique).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  }
  if (v && typeof v === 'object') {
    return Object.fromEntries(
      Object.entries(v as Record<string, unknown>)
        .filter(([k]) => !CLES_VOLATILES.has(k))
        .map(([k, x]) => [k, canonique(x)])
        .sort(([a], [b]) => (a as string).localeCompare(b as string)),
    );
  }
  return normaliserValeur(v);
}

export const egal = (a: unknown, b: unknown): boolean =>
  JSON.stringify(canonique(a)) === JSON.stringify(canonique(b));

const lire = (objet: Record<string, unknown> | null | undefined, chemin: string): unknown => {
  let courant: unknown = objet;
  for (const morceau of chemin.split('.')) {
    if (courant == null || typeof courant !== 'object') return undefined;
    courant = (courant as Record<string, unknown>)[morceau];
  }
  return courant;
};

export interface ResultatFusion {
  /** Ce qui reste à envoyer sans discussion. */
  patch: Record<string, unknown>;
  /** Ce que les deux côtés ont modifié différemment. */
  conflits: ConflitChamp[];
}

export function fusionner(
  base: Record<string, unknown> | null | undefined,
  mien: Record<string, unknown>,
  serveur: Record<string, unknown>,
): ResultatFusion {
  const patch: Record<string, unknown> = {};
  const conflits: ConflitChamp[] = [];

  const poser = (chemin: string, valeur: unknown) => {
    const [cle, sous] = chemin.split('.');
    if (sous === undefined) patch[cle] = valeur;
    else patch[cle] = { ...((patch[cle] as Record<string, unknown>) ?? {}), [sous]: valeur };
  };

  for (const [cle, valeur] of Object.entries(mien)) {
    if (CLES_HORS_FICHE.includes(cle) || valeur === undefined) continue;

    if (cle in COLLECTIONS) {
      const cleFiche = COLLECTIONS[cle];
      const serveurBouge = !egal(lire(base, cleFiche), lire(serveur, cleFiche));
      if (!serveurBouge) patch[cle] = valeur;
      else {
        conflits.push({
          champ: cle,
          base: lire(base, cleFiche),
          mien: valeur,
          serveur: lire(serveur, cleFiche),
          collection: true,
        });
      }
      continue;
    }

    const chemins =
      EMBARQUES.includes(cle) && valeur && typeof valeur === 'object'
        ? Object.entries(valeur as Record<string, unknown>).map(([s, v]) => [`${cle}.${s}`, v] as const)
        : ([[cle, valeur]] as const);

    for (const [chemin, v] of chemins) {
      if (v === undefined || v === MASQUE) continue;
      const comparable = !OPAQUES.has(chemin);
      const aBouge = comparable ? !egal(v, lire(base, chemin)) : true;
      if (!aBouge) continue;
      const serveurBouge = !egal(lire(base, chemin), lire(serveur, chemin));
      if (!serveurBouge) poser(chemin, v);
      else if (comparable && egal(v, lire(serveur, chemin))) continue;
      else {
        conflits.push({ champ: chemin, base: lire(base, chemin), mien: v, serveur: lire(serveur, chemin) });
      }
    }
  }
  return { patch, conflits };
}

/** Ajoute au patch les champs où l'agent a choisi sa version. */
export function appliquerChoix(
  resultat: ResultatFusion,
  mien: Record<string, unknown>,
  choix: Record<string, 'mien' | 'serveur'>,
): Record<string, unknown> {
  const patch = structuredClone(resultat.patch);
  for (const c of resultat.conflits) {
    if (choix[c.champ] !== 'mien') continue;
    const [cle, sous] = c.champ.split('.');
    if (sous === undefined) patch[cle] = mien[cle];
    else {
      const source = (mien[cle] as Record<string, unknown> | undefined)?.[sous];
      patch[cle] = { ...((patch[cle] as Record<string, unknown>) ?? {}), [sous]: source };
    }
  }
  return patch;
}

/** Retire des valeurs le masque de champ sensible : ne jamais le renvoyer au serveur. */
export function sansMasque<T extends Record<string, unknown>>(payload: T): T {
  const propre: Record<string, unknown> = {};
  for (const [cle, valeur] of Object.entries(payload)) {
    if (valeur === MASQUE) continue;
    if (valeur && typeof valeur === 'object' && !Array.isArray(valeur)) {
      propre[cle] = Object.fromEntries(Object.entries(valeur).filter(([, v]) => v !== MASQUE));
    } else propre[cle] = valeur;
  }
  return propre as T;
}

export interface Referentiels {
  modules: Map<string, Record<string, unknown>>;
  ressources: Map<string, Record<string, unknown>>;
}

/**
 * Superpose une saisie (corps du POST/PATCH) sur une fiche, pour l'afficher
 * dans la copie locale avant synchronisation. Les collections sont rendues dans
 * la forme de `findOneDetail` ; les relations (module, ressource) sont
 * retrouvées dans les référentiels en cache, faute de quoi la ligne s'affiche
 * avec un libellé vide plutôt que de casser la page.
 */
export function superposer(
  fiche: Record<string, unknown>,
  dto: Record<string, unknown>,
  refs: Referentiels,
): Record<string, unknown> {
  const sortie: Record<string, unknown> = { ...fiche };
  for (const [cle, valeur] of Object.entries(sansMasque(dto))) {
    if (CLES_HORS_FICHE.includes(cle) || valeur === undefined) continue;

    if (EMBARQUES.includes(cle) && valeur && typeof valeur === 'object') {
      sortie[cle] = { ...((fiche[cle] as Record<string, unknown>) ?? {}), ...(valeur as Record<string, unknown>) };
      continue;
    }

    switch (cle) {
      case 'supervision':
        sortie.supervisions = valeur ? [valeur] : [];
        break;
      case 'contrat':
        sortie.contrats = valeur ? [valeur] : [];
        break;
      case 'parcoursFormation': {
        const p = valeur as { anneeEnrolement?: number; validations?: { moduleFormationId: string; anneeValidation?: number }[] };
        sortie.parcoursFormation = {
          anneeEnrolement: p.anneeEnrolement ?? null,
          validations: (p.validations ?? []).map((v) => ({
            ...v,
            moduleFormation: refs.modules.get(v.moduleFormationId) ?? { id: v.moduleFormationId },
          })),
        };
        break;
      }
      case 'dotations':
        sortie.dotations = ((valeur as { ressourceId: string }[]) ?? []).map((d) => ({
          ...d,
          ressource: refs.ressources.get(d.ressourceId) ?? { id: d.ressourceId },
        }));
        break;
      case 'besoinsRenforcementModuleIds':
        sortie.besoinsRenforcement = ((valeur as string[]) ?? []).map((moduleFormationId) => ({
          moduleFormationId,
          moduleFormation: refs.modules.get(moduleFormationId) ?? { id: moduleFormationId },
        }));
        break;
      case 'zonesInterventionLocaliteIds':
        sortie.zonesIntervention = ((valeur as string[]) ?? []).map((localiteId) => ({ localiteId }));
        break;
      default:
        sortie[cle] = valeur;
    }
  }
  return sortie;
}

/** Fusionne deux corps de requête successifs sur la même fiche : le plus récent l'emporte champ par champ. */
export function cumulerCorps(
  ancien: Record<string, unknown>,
  recent: Record<string, unknown>,
): Record<string, unknown> {
  const sortie: Record<string, unknown> = { ...ancien };
  for (const [cle, valeur] of Object.entries(recent)) {
    if (EMBARQUES.includes(cle) && valeur && typeof valeur === 'object') {
      sortie[cle] = { ...((ancien[cle] as Record<string, unknown>) ?? {}), ...(valeur as Record<string, unknown>) };
    } else sortie[cle] = valeur;
  }
  return sortie;
}
