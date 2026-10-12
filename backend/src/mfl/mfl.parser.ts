import {
  ATTRIBUTS_PAR_DEFAUT,
  ChaineMfl,
  FosaMfl,
  MflError,
  NiveauMfl,
  NomAttribut,
  UniteMfl,
} from './mfl.types';

type Dictionnaire = Record<string, unknown>;

const estObjet = (v: unknown): v is Dictionnaire =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Lit une clé sans tenir compte de la casse du premier caractère (`Id` / `id`). */
function cle(o: Dictionnaire | undefined, nom: string): unknown {
  if (!o) return undefined;
  if (nom in o) return o[nom];
  const autre =
    nom[0] === nom[0].toUpperCase()
      ? nom[0].toLowerCase()
      : nom[0].toUpperCase();
  return o[autre + nom.slice(1)];
}

const texte = (v: unknown): string | null =>
  typeof v === 'string' && v.trim() !== '' ? v.trim() : null;

/**
 * Lit `organisationUnits` de l'export DHIS2 (`/fosas/exporter/dhis`). Une unité sans
 * identifiant ni nom est ignorée : on préfère la compter que de planter la synchro.
 */
export function lireUnites(payload: unknown): {
  unites: UniteMfl[];
  ignorees: number;
} {
  const liste = estObjet(payload)
    ? (cle(payload, 'organisationUnits') ?? cle(payload, 'OrganisationUnits'))
    : undefined;
  if (!Array.isArray(liste)) {
    throw new MflError(
      'FORMAT',
      'Export DHIS2 inattendu : pas de liste « organisationUnits ». Le format a-t-il changé ?',
    );
  }
  const unites: UniteMfl[] = [];
  let ignorees = 0;
  for (const brut of liste) {
    if (!estObjet(brut)) {
      ignorees++;
      continue;
    }
    const id = texte(cle(brut, 'Id'));
    const nom = texte(cle(brut, 'Name')) ?? texte(cle(brut, 'ShortName'));
    if (!id || !nom) {
      ignorees++;
      continue;
    }
    const parent = cle(brut, 'Parent');
    const valeurs = cle(brut, 'AttributeValues');
    const attributs: Record<string, string> = {};
    if (Array.isArray(valeurs)) {
      for (const v of valeurs) {
        if (!estObjet(v)) continue;
        const attribut = cle(v, 'Attribute');
        const idAttribut = estObjet(attribut)
          ? texte(cle(attribut, 'Id'))
          : null;
        const valeur = texte(cle(v, 'Value'));
        if (idAttribut && valeur !== null)
          attributs[idAttribut.toLowerCase()] = valeur;
      }
    }
    unites.push({
      id,
      nom,
      code: texte(cle(brut, 'Code')),
      parentId: estObjet(parent) ? texte(cle(parent, 'Id')) : null,
      ouverture: texte(cle(brut, 'OpeningDate')),
      attributs,
    });
  }
  return { unites, ignorees };
}

/** Identifiants d'attributs : ceux du manuel, éventuellement remplacés (JSON `{ "statut": "xxx" }`). */
export function lireIdentifiantsAttributs(
  surcharge?: string,
): Record<NomAttribut, string> {
  const ids: Record<NomAttribut, string> = { ...ATTRIBUTS_PAR_DEFAUT };
  if (!surcharge?.trim()) return ids;
  try {
    const remplacements = JSON.parse(surcharge) as Record<string, unknown>;
    for (const nom of Object.keys(ids) as NomAttribut[]) {
      const v = remplacements[nom];
      if (typeof v === 'string' && v.trim()) ids[nom] = v.trim();
    }
  } catch {
    throw new MflError(
      'CONFIGURATION',
      'MFL_ATTRIBUTS_JSON n\'est pas un JSON valide (attendu : {"statut": "identifiant", …}).',
    );
  }
  return ids;
}

const NIVEAUX_DU_BAS_VERS_LE_HAUT: NiveauMfl[] = [
  'aire',
  'commune',
  'district',
  'departement',
  'region',
];

/**
 * Une unité est une FOSA quand elle porte les attributs d'une formation sanitaire
 * (type, statut, catégorie ou identifiant MFL) ; les niveaux de la hiérarchie
 * (région, département, district, commune, aire de santé) n'en portent pas.
 */
export function estFosa(
  u: UniteMfl,
  ids: Record<NomAttribut, string>,
): boolean {
  return [ids.type, ids.statut, ids.categorie, ids.guid].some(
    (a) => u.attributs[a.toLowerCase()] !== undefined,
  );
}

/**
 * Sépare les FOSA des niveaux de hiérarchie et reconstitue pour chaque FOSA la
 * chaîne région → département → district → commune → aire de santé en suivant
 * `Parent.Id`. Le manuel ne donne pas le niveau de chaque unité : il se déduit de
 * la profondeur (cinq niveaux au-dessus de la FOSA). Un export partiel
 * (`PatchDate`) ne contient pas les parents : la chaîne est alors incomplète et
 * l'appelant ne doit pas s'en servir pour déplacer la FOSA.
 */
export function extraireFosas(
  unites: UniteMfl[],
  ids: Record<NomAttribut, string>,
): {
  fosas: FosaMfl[];
  hierarchie: { niveau: NiveauMfl; nom: string; id: string }[];
  avertissements: string[];
} {
  const parId = new Map(unites.map((u) => [u.id, u]));
  const fosas: FosaMfl[] = [];
  const hierarchie: { niveau: NiveauMfl; nom: string; id: string }[] = [];
  const avertissements: string[] = [];
  const vus = new Set<string>();

  const chaineDe = (
    u: UniteMfl,
  ): { ancetres: UniteMfl[]; complete: boolean } => {
    const ancetres: UniteMfl[] = [];
    const garde = new Set<string>([u.id]);
    let courant = u.parentId ? parId.get(u.parentId) : undefined;
    let manque = Boolean(u.parentId) && !courant;
    while (courant) {
      if (garde.has(courant.id)) {
        avertissements.push(
          `Boucle dans la hiérarchie MFL autour de « ${courant.nom} »`,
        );
        break;
      }
      garde.add(courant.id);
      ancetres.unshift(courant);
      const suivant = courant.parentId
        ? parId.get(courant.parentId)
        : undefined;
      if (courant.parentId && !suivant) manque = true;
      courant = suivant;
    }
    return { ancetres, complete: !manque };
  };

  const nomsDe = (u: UniteMfl): { chaine: ChaineMfl; complete: boolean } => {
    const { ancetres, complete } = chaineDe(u);
    const chaine: ChaineMfl = {
      region: null,
      departement: null,
      district: null,
      commune: null,
      aire: null,
    };
    let liste = ancetres;
    // Une racine en plus (« Cameroun ») se laisse de côté.
    if (complete && liste.length === 6) liste = liste.slice(1);
    if (complete && liste.length < 5) {
      // Hiérarchie plus courte que prévu : le plus haut est la région.
      const haut: NiveauMfl[] = [
        'region',
        'departement',
        'district',
        'commune',
        'aire',
      ];
      liste.forEach((a, i) => (chaine[haut[i]] = a.nom));
    } else {
      // Sinon on part de la FOSA : son parent direct est l'aire de santé.
      [...liste].reverse().forEach((a, i) => {
        const niveau = NIVEAUX_DU_BAS_VERS_LE_HAUT[i];
        if (niveau) chaine[niveau] = a.nom;
      });
    }
    return { chaine, complete: complete && liste.length === 5 };
  };

  for (const u of unites) {
    if (vus.has(u.id)) {
      avertissements.push(`Identifiant MFL en double dans l'export : ${u.id}`);
      continue;
    }
    vus.add(u.id);
    if (!estFosa(u, ids)) continue;
    const { chaine, complete } = nomsDe(u);
    const a = (nom: NomAttribut) => u.attributs[ids[nom].toLowerCase()] ?? null;
    fosas.push({
      id: u.id,
      code: u.code,
      guid: a('guid'),
      nom: u.nom,
      type: a('type'),
      statut: a('statut'),
      categorie: a('categorie'),
      tutelle: a('tutelle'),
      fonctionnelle: a('fonctionnelle'),
      localisation: a('localisation'),
      legalite: a('legalite'),
      suspension: a('suspension'),
      validation: a('validation'),
      parentId: u.parentId,
      chaine,
      chaineComplete: complete,
    });
  }

  // Niveaux de la hiérarchie, pour le rapprochement avec notre référentiel : ceux dont
  // la profondeur est connue (au moins un descendant FOSA avec une chaîne complète).
  const dejaVu = new Set<string>();
  for (const f of fosas) {
    if (!f.chaineComplete) continue;
    let courant: UniteMfl | undefined = f.parentId
      ? parId.get(f.parentId)
      : undefined;
    let i = 0;
    while (courant && i < NIVEAUX_DU_BAS_VERS_LE_HAUT.length) {
      if (!dejaVu.has(courant.id)) {
        dejaVu.add(courant.id);
        hierarchie.push({
          niveau: NIVEAUX_DU_BAS_VERS_LE_HAUT[i],
          nom: courant.nom,
          id: courant.id,
        });
      }
      courant = courant.parentId ? parId.get(courant.parentId) : undefined;
      i++;
    }
  }
  return { fosas, hierarchie, avertissements };
}

export interface Coordonnees {
  lat: number;
  lng: number;
}

/** Cadre approximatif du Cameroun : au-delà, ou à (0, 0), la valeur est tenue pour inconnue. */
export function coordonneesValides(
  lat: unknown,
  lng: unknown,
): Coordonnees | null {
  if (typeof lat !== 'number' || typeof lng !== 'number') return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat === 0 && lng === 0) return null;
  if (lat < 1.5 || lat > 13.5 || lng < 8 || lng > 16.5) return null;
  return { lat, lng };
}

/**
 * Coordonnées lues dans le Bundle FHIR (l'export DHIS2 n'en porte pas), par code de FOSA
 * (`identifier[0].value`). Renvoie aussi le nombre de valeurs écartées (0,0 ou hors cadre).
 */
export function lireCoordonneesFhir(bundle: unknown): {
  parCode: Map<string, Coordonnees>;
  ecartees: number;
} {
  const parCode = new Map<string, Coordonnees>();
  let ecartees = 0;
  const entrees = estObjet(bundle) ? cle(bundle, 'entry') : undefined;
  if (!Array.isArray(entrees)) return { parCode, ecartees };
  for (const entree of entrees) {
    const ressource = estObjet(entree) ? cle(entree, 'resource') : undefined;
    if (!estObjet(ressource)) continue;
    const identifiants = cle(ressource, 'identifier');
    const code =
      Array.isArray(identifiants) && estObjet(identifiants[0])
        ? texte(cle(identifiants[0], 'value'))
        : null;
    const adresses = cle(ressource, 'address');
    const extensions =
      Array.isArray(adresses) && estObjet(adresses[0])
        ? cle(adresses[0], 'extension')
        : undefined;
    if (!code || !Array.isArray(extensions)) continue;
    let lat: unknown;
    let lng: unknown;
    for (const e of extensions) {
      if (!estObjet(e)) continue;
      const url = texte(cle(e, 'url'));
      if (url === 'latitude') lat = cle(e, 'valueDecimal');
      if (url === 'longitude') lng = cle(e, 'valueDecimal');
    }
    const point = coordonneesValides(lat, lng);
    if (point) parCode.set(code, point);
    else if (lat !== undefined || lng !== undefined) ecartees++;
  }
  return { parCode, ecartees };
}
