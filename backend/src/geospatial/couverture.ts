/**
 * Couverture en ASC par territoire, au format attendu par le WebGIS du Dr
 * Wasnyo (SIG-ASC, DOSTS) : `documentation_technique_migration.md` §4 et §5.5.
 * Les couches (géométrie, noms, population WorldPop, résultats AccessMod)
 * viennent de son livrable ; les effectifs, ratios et classes sont calculés ici
 * à partir du registre. Module pur : le service fournit les effectifs.
 */

export const NIVEAUX = [
  'regions',
  'departements',
  'arrondissements',
  'districts_sante',
  'aires_sante',
] as const;
export type Niveau = (typeof NIVEAUX)[number];

/** Effectifs d'un territoire. Un agent à plusieurs catégories compte dans chacune, une fois dans le total. */
export interface Effectifs {
  actifs: number;
  /** Inactifs et décédés : agents à remplacer (définition du SIG-ASC). */
  inactifs: number;
  ascp: number;
  accra: number;
  aps: number;
  pereEducateur: number;
  mereNavigatrice: number;
  relais: number;
  /** Autres acteurs : distributeurs communautaires, mentors TB, papas champions et « Autre » (EFF_OTH_A du SIG-ASC). */
  autres: number;
}

/** Effectifs du registre pour une adresse (région, district, aire) telle que la fiche la porte. */
export interface LigneEffectifs extends Effectifs {
  region: string | null;
  district: string | null;
  aire: string | null;
}

export interface Feature {
  type: 'Feature';
  geometry: unknown;
  properties: Record<string, unknown>;
}
export interface Couche {
  type: 'FeatureCollection';
  features: Feature[];
}

/** Référentiel du LMASC : sert à relier les codes des couches aux noms portés par les fiches. */
export interface Referentiel {
  /** codeSource du district (« DS-ABO ») → nom. */
  districts: Map<string, string>;
  /** codeSource de l'aire (« 08TIG02 ») → noms de l'aire et de son district. */
  aires: Map<string, { aire: string; district: string }>;
}

const VIDE: Effectifs = {
  actifs: 0,
  inactifs: 0,
  ascp: 0,
  accra: 0,
  aps: 0,
  pereEducateur: 0,
  mereNavigatrice: 0,
  relais: 0,
  autres: 0,
};

/** Texte d'une propriété GeoJSON (chaîne ou nombre), vide sinon. */
const texteDe = (v: unknown): string =>
  typeof v === 'string' || typeof v === 'number' ? String(v) : '';

/** Sans accents, casse, espaces ni ponctuation. */
export function cle(texte: unknown): string {
  return texteDe(texte)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

/** Écritures différentes d'un même territoire entre les couches du SIG-ASC et le référentiel. */
const ALIAS = new Map<string, string>([
  ['southwest', 'sudouest'],
  ['northwest', 'nordouest'],
  ['farnorth', 'extremenord'],
  ['kadei', 'kadey'],
  ['mafouetafamba', 'mefouetafamba'],
  ['kupemanengumba', 'koupemanengouba'],
]);
const cleTerritoire = (texte: unknown) => {
  const k = cle(texte);
  return ALIAS.get(k) ?? k;
};

function ajouter(a: Effectifs, b: Effectifs): Effectifs {
  return {
    actifs: a.actifs + b.actifs,
    inactifs: a.inactifs + b.inactifs,
    ascp: a.ascp + b.ascp,
    accra: a.accra + b.accra,
    aps: a.aps + b.aps,
    pereEducateur: a.pereEducateur + b.pereEducateur,
    mereNavigatrice: a.mereNavigatrice + b.mereNavigatrice,
    relais: a.relais + b.relais,
    autres: a.autres + b.autres,
  };
}

function cumuler(cible: Map<string, Effectifs>, k: string, e: Effectifs): void {
  cible.set(k, ajouter(cible.get(k) ?? VIDE, e));
}

const arrondi1 = (v: number) => Math.round(v * 10) / 10;

/** Seuil du SIG-ASC (MIN_TOTAL_ASC_FOR_PCT) : en dessous, le pourcentage d'inactifs n'est pas significatif. */
const MIN_POUR_POURCENTAGE = 5;

/**
 * Classe normative : 1 ASCp pour 1 000 habitants en milieu rural (couverte),
 * jusqu'à 2 499 conforme en milieu urbain, au-delà sous-couverte.
 */
export function classeCouverture(
  population: number | null,
  ascp: number,
): string {
  if (!population || population <= 0) return 'pop_manquante';
  if (ascp === 0) return 'aucun_ascp_actif';
  const ratio = population / ascp;
  if (ratio <= 1000) return 'couverte';
  if (ratio < 2500) return 'couverte_si_urbain';
  return 'sous_couverte';
}

/** Champs calculés d'une entité, noms et types exacts du contrat SIG-ASC. */
export function champsCalcules(
  e: Effectifs,
  population: number | null,
): Record<string, number | string | null> {
  const totalAscPourPct = e.actifs + e.inactifs;
  const pop = population && population > 0 ? population : null;
  return {
    EFF_TOT_A: e.actifs,
    EFF_ASCP_A: e.ascp,
    EFF_ACC_A: e.accra,
    EFF_APS_A: e.aps,
    EFF_PE_A: e.pereEducateur,
    EFF_MM_A: e.mereNavigatrice,
    EFF_RC_A: e.relais,
    EFF_OTH_A: e.autres,
    EFF_TOT_I: e.inactifs,
    PCT_INACT:
      totalAscPourPct >= MIN_POUR_POURCENTAGE
        ? arrondi1((e.inactifs / totalAscPourPct) * 100)
        : null,
    RATIO_ASCP: pop && e.ascp ? arrondi1(pop / e.ascp) : null,
    RATIO_TOT: pop && e.actifs ? arrondi1(pop / e.actifs) : null,
    CLASSE_CVG: classeCouverture(pop, e.ascp),
  };
}

const nombre = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v)
    ? v
    : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))
      ? Number(v)
      : null;

/**
 * Population de l'entité : `popTotal` pour les aires de santé, `POP_TOT` pour
 * les autres niveaux (règle du SIG-ASC, sans repli de l'un sur l'autre). Les
 * arrondissements livrés n'ont pas de `POP_TOT` : on le prend de leur
 * `popTotal` (même source WorldPop), arrondi comme les autres niveaux.
 */
function population(niveau: Niveau, p: Record<string, unknown>): number | null {
  if (niveau === 'aires_sante') return nombre(p.popTotal);
  const pop = nombre(p.POP_TOT);
  if (pop !== null) return pop;
  if (niveau === 'arrondissements') {
    const brute = nombre(p.popTotal);
    return brute === null ? null : Math.round(brute);
  }
  return null;
}

/** Clé d'une aire de santé : son district et son nom, tels que les fiches les écrivent. */
const cleAire = (district: unknown, aire: unknown) =>
  `${cleTerritoire(district)}|${cleTerritoire(aire)}`;

export interface Localisation {
  /** Fiches prises en compte (périmètre et filtres appliqués). */
  fiches: number;
  /** Fiches rattachées à une entité de la couche demandée. */
  rattachees: number;
}

/**
 * Remplit les champs calculés de chaque entité de la couche. Les régions et
 * districts se comptent depuis l'adresse de la fiche ; les aires, depuis le
 * couple district + aire (relié au code `Code_AS` de la couche par le
 * référentiel) ; départements et arrondissements, en additionnant leurs aires
 * (les fiches n'en portent pas, la couche des aires dit où chacune se trouve).
 */
export function remplirCouche(
  niveau: Niveau,
  couche: Couche,
  aires: Couche,
  lignes: LigneEffectifs[],
  referentiel: Referentiel,
): { couche: Couche; localisation: Localisation } {
  const parRegion = new Map<string, Effectifs>();
  const parDistrict = new Map<string, Effectifs>();
  const parAire = new Map<string, Effectifs>();
  let fiches = 0;
  for (const l of lignes) {
    fiches += l.actifs + l.inactifs;
    if (l.region) cumuler(parRegion, cleTerritoire(l.region), l);
    if (l.district) cumuler(parDistrict, cleTerritoire(l.district), l);
    if (l.district && l.aire) cumuler(parAire, cleAire(l.district, l.aire), l);
  }

  // Aire de la couche → clé des fiches : par son code au référentiel, à défaut par ses noms.
  const cleDeFeatureAire = (p: Record<string, unknown>) => {
    const ref = referentiel.aires.get(texteDe(p.Code_AS));
    return ref
      ? cleAire(ref.district, ref.aire)
      : cleAire(p.District_S, p.Nom_AS);
  };
  // District de la couche : par son nom s'il figure au référentiel, sinon par son code — sauf
  // si ce code mène à un district qu'une autre entité de la couche porte déjà sous son nom :
  // des districts récents reprennent le code de leur district d'origine (Gawar et Tourou
  // portent « MOK », celui de Mokolo) et ne doivent pas en recevoir les agents.
  const nomsDistricts = new Set(
    [...referentiel.districts.values()].map(cleTerritoire),
  );
  const pris = new Set<string>();
  for (const f of couche.features)
    if (niveau === 'districts_sante') {
      const k = cleTerritoire(f.properties.District_S);
      if (nomsDistricts.has(k)) pris.add(k);
    }
  const cleDeFeatureDistrict = (p: Record<string, unknown>) => {
    const parNom = cleTerritoire(p.District_S);
    if (nomsDistricts.has(parNom)) return parNom;
    const parCode = referentiel.districts.get(`DS-${texteDe(p.Code_DS)}`);
    const cleCode = parCode ? cleTerritoire(parCode) : null;
    return cleCode && !pris.has(cleCode) ? cleCode : parNom;
  };

  // Agrégats par département et arrondissement à partir des aires ; nombre d'aires par territoire.
  const parDepartement = new Map<string, Effectifs>();
  const parArrondissement = new Map<string, Effectifs>();
  const nbAires = new Map<string, number>();
  const compter = (k: string) => nbAires.set(k, (nbAires.get(k) ?? 0) + 1);
  const airesVues = new Set<string>();
  for (const f of aires.features) {
    const p = f.properties;
    const k = cleDeFeatureAire(p);
    compter(`regions|${cleTerritoire(p.Nom_Region)}`);
    compter(`departements|${cleTerritoire(p.Nom_Dept)}`);
    compter(`arrondissements|${cleTerritoire(p.Nom_Arrond)}`);
    compter(`districts_sante|${cleDeFeatureDistrict(p)}`);
    // Deux entités de la couche pour une même aire (codes dupliqués) : ses agents ne comptent qu'une fois.
    if (airesVues.has(k)) continue;
    airesVues.add(k);
    const e = parAire.get(k);
    if (!e) continue;
    cumuler(parDepartement, cleTerritoire(p.Nom_Dept), e);
    cumuler(parArrondissement, cleTerritoire(p.Nom_Arrond), e);
  }

  const source: Record<
    Niveau,
    {
      effectifs: Map<string, Effectifs>;
      cle: (p: Record<string, unknown>) => string;
    }
  > = {
    regions: { effectifs: parRegion, cle: (p) => cleTerritoire(p.NAME_1) },
    departements: {
      effectifs: parDepartement,
      cle: (p) => cleTerritoire(p.NAME_2),
    },
    arrondissements: {
      effectifs: parArrondissement,
      cle: (p) => cleTerritoire(p.NAME_3),
    },
    districts_sante: { effectifs: parDistrict, cle: cleDeFeatureDistrict },
    aires_sante: { effectifs: parAire, cle: cleDeFeatureAire },
  };

  const { effectifs, cle: cleDe } = source[niveau];
  const rattachees = new Set<string>();
  const features = couche.features.map((f) => {
    const k = cleDe(f.properties);
    const e = effectifs.get(k);
    if (e) rattachees.add(k);
    const nb = nbAires.get(`${niveau}|${k}`);
    return {
      ...f,
      properties: {
        ...f.properties,
        ...(niveau !== 'aires_sante'
          ? { POP_TOT: population(niveau, f.properties) }
          : {}),
        ...champsCalcules(e ?? VIDE, population(niveau, f.properties)),
        ...(niveau !== 'aires_sante' && nb !== undefined
          ? { NB_AIRES: nb }
          : {}),
      },
    };
  });
  let compte = 0;
  for (const k of rattachees) {
    const e = effectifs.get(k);
    if (e) compte += e.actifs + e.inactifs;
  }
  return {
    couche: { type: 'FeatureCollection', features },
    localisation: { fiches, rattachees: compte },
  };
}
