/**
 * Couverture en ASC par territoire, au format attendu par le WebGIS du Dr
 * Wasnyo (SIG-ASC, DOSTS) : `documentation_technique_migration.md` §4 et §5.5,
 * et son dictionnaire des champs (annexe A, décembre 2026), dont les règles sont
 * reprises ici. Les couches (géométrie, noms, population WorldPop, résultats
 * AccessMod) viennent de son livrable ; les effectifs, ratios et classes sont
 * calculés ici à partir du registre. Module pur : le service fournit les effectifs.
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
  /** ASCp déclarés par les programmes mais pas encore recensés individuellement (EFF_ASCP_NR). */
  ascpNonRecenses: number;
  /** Agents de l'adresse hors retirés, recensés ou non : sans aucun, l'aire n'est « pas documentée » (donnee_manquante). */
  fiches: number;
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
  ascpNonRecenses: 0,
  fiches: 0,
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
    ascpNonRecenses: a.ascpNonRecenses + b.ascpNonRecenses,
    fiches: a.fiches + b.fiches,
  };
}

function cumuler(cible: Map<string, Effectifs>, k: string, e: Effectifs): void {
  cible.set(k, ajouter(cible.get(k) ?? VIDE, e));
}

const arrondi1 = (v: number) => Math.round(v * 10) / 10;

/** Seuil du SIG-ASC (MIN_TOTAL_ASC_FOR_PCT) : en dessous, le pourcentage d'inactifs n'est pas significatif. */
const MIN_POUR_POURCENTAGE = 5;

/** Norme nationale : habitants par ASCp au plus, en milieu rural (et semi-urbain) puis urbain. */
export const SEUIL_RURAL = 1000;
export const SEUIL_URBAIN = 2500;

/** Norme applicable à une aire selon son milieu de résidence (`Categorie_AS`) ; semi-urbain traité comme rural. */
export const seuilDuMilieu = (categorie: unknown): number =>
  cle(categorie) === 'urbaine' ? SEUIL_URBAIN : SEUIL_RURAL;

/**
 * Classe de couverture (annexe A du SIG-ASC) : `couverte` si le ratio
 * habitants par ASCp n'excède pas le seuil du milieu, `sous_couverte` sinon,
 * `aucun_ascp_actif` si le territoire est documenté sans aucun ASCp actif,
 * `donnee_manquante` s'il n'est rattaché à aucun effectif (jamais remplacé par zéro).
 */
export function classeCouverture(
  documente: boolean,
  population: number | null,
  ascp: number,
  seuil: number = SEUIL_RURAL,
): string {
  if (!documente || !population || population <= 0) return 'donnee_manquante';
  if (ascp === 0) return 'aucun_ascp_actif';
  return population / ascp <= seuil ? 'couverte' : 'sous_couverte';
}

/**
 * Champs calculés d'une entité, noms et types exacts du contrat SIG-ASC.
 * `documente` : l'effectif est connu (au moins une fiche). Sans cela, ratios et
 * classe restent vides ; avec un effectif nul, le ratio vaut zéro par convention.
 */
export function champsCalcules(
  e: Effectifs,
  population: number | null,
  documente: boolean,
  seuil: number = SEUIL_RURAL,
): Record<string, number | string | null> {
  const totalAscPourPct = e.actifs + e.inactifs;
  const pop = population && population > 0 ? population : null;
  return {
    EFF_TOT_A: e.actifs,
    EFF_ASCP_A: e.ascp,
    EFF_ASCP_NR: e.ascpNonRecenses,
    EFF_ASCP_ANR: e.ascp + e.ascpNonRecenses,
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
    RATIO_ASCP: pop && documente ? (e.ascp ? arrondi1(pop / e.ascp) : 0) : null,
    RATIO_TOT: pop && e.actifs ? arrondi1(pop / e.actifs) : null,
    CLASSE_CVG: classeCouverture(documente, pop, e.ascp, seuil),
  };
}

const nombre = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v)
    ? v
    : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))
      ? Number(v)
      : null;

/** Clé d'une aire de santé : son district et son nom, tels que les fiches les écrivent. */
const cleAire = (district: unknown, aire: unknown) =>
  `${cleTerritoire(district)}|${cleTerritoire(aire)}`;

export interface Localisation {
  /** Agents pris en compte (périmètre et filtres appliqués, agents retirés exclus). */
  fiches: number;
  /** Agents rattachés à une aire de la couche des aires de santé. */
  rattachees: number;
}

type NiveauAgrege = Exclude<Niveau, 'aires_sante'>;

/** Cumul d'un territoire agrégé : somme de ses aires documentées (annexe A du SIG-ASC). */
interface Cumul {
  effectifs: Effectifs;
  /** `POP_TOT` : population des seules aires documentées, dénominateur du ratio. */
  population: number;
  aires: number;
  nonResolues: number;
  couvertes: number;
}
const cumulVide = (): Cumul => ({
  effectifs: VIDE,
  population: 0,
  aires: 0,
  nonResolues: 0,
  couvertes: 0,
});

/**
 * Remplit les champs calculés de chaque entité de la couche. Les effectifs
 * se lisent par aire (couple district + aire de la fiche, relié au code
 * `Code_AS` de la couche par le référentiel) ; régions, départements,
 * arrondissements et districts additionnent leurs aires documentées, comme le
 * SIG-ASC et son rapport : les fiches sans aire reconnue n'entrent pas dans
 * ces totaux (voir `Localisation`). La classe d'une aire suit la norme de son
 * milieu de résidence ; celle d'un territoire agrégé, la norme rurale.
 */
export function remplirCouche(
  niveau: Niveau,
  couche: Couche,
  aires: Couche,
  lignes: LigneEffectifs[],
  referentiel: Referentiel,
): { couche: Couche; localisation: Localisation } {
  const parAire = new Map<string, Effectifs>();
  let fiches = 0;
  for (const l of lignes) {
    fiches += l.fiches;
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

  // Chaque aire de la couche : sa classe, puis le cumul des territoires qui la contiennent.
  const territoires: Record<NiveauAgrege, Map<string, Cumul>> = {
    regions: new Map(),
    departements: new Map(),
    arrondissements: new Map(),
    districts_sante: new Map(),
  };
  const airesVues = new Set<string>();
  let rattachees = 0;
  for (const f of aires.features) {
    const p = f.properties;
    const k = cleDeFeatureAire(p);
    const e = parAire.get(k);
    const pop = nombre(p.popTotal);
    const classe = classeCouverture(
      !!e && e.fiches > 0,
      pop,
      e?.ascp ?? 0,
      seuilDuMilieu(p.Categorie_AS),
    );
    // Deux entités de la couche pour une même aire (codes dupliqués) : ses agents ne comptent qu'une fois.
    const premiere = !airesVues.has(k);
    airesVues.add(k);
    if (premiere && e) rattachees += e.fiches;
    const cles: Record<NiveauAgrege, string> = {
      regions: cleTerritoire(p.Nom_Region),
      departements: cleTerritoire(p.Nom_Dept),
      arrondissements: cleTerritoire(p.Nom_Arrond),
      districts_sante: cleDeFeatureDistrict(p),
    };
    for (const n of Object.keys(cles) as NiveauAgrege[]) {
      const c = territoires[n].get(cles[n]) ?? cumulVide();
      c.aires += 1;
      if (classe === 'donnee_manquante') c.nonResolues += 1;
      else {
        if (classe === 'couverte') c.couvertes += 1;
        if (premiere && e) {
          c.effectifs = ajouter(c.effectifs, e);
          c.population += pop ?? 0;
        }
      }
      territoires[n].set(cles[n], c);
    }
  }

  const features = couche.features.map((f) => {
    const p = f.properties;
    if (niveau === 'aires_sante') {
      const e = parAire.get(cleDeFeatureAire(p));
      const documente = !!e && e.fiches > 0;
      return {
        ...f,
        properties: {
          ...p,
          ...champsCalcules(
            e ?? VIDE,
            nombre(p.popTotal),
            documente,
            seuilDuMilieu(p.Categorie_AS),
          ),
          ...(documente ? { STATUT_SRC: 'registre_lmasc' } : {}),
        },
      };
    }
    const cleDe: Record<NiveauAgrege, string> = {
      regions: cleTerritoire(p.NAME_1),
      departements: cleTerritoire(p.NAME_2),
      arrondissements: cleTerritoire(p.NAME_3),
      districts_sante: cleDeFeatureDistrict(p),
    };
    const c = territoires[niveau].get(cleDe[niveau]);
    const resolues = c ? c.aires - c.nonResolues : 0;
    return {
      ...f,
      properties: {
        ...p,
        POP_TOT: resolues > 0 && c ? Math.round(c.population) : null,
        ...champsCalcules(
          c?.effectifs ?? VIDE,
          c?.population ?? null,
          resolues > 0,
        ),
        ...(c
          ? {
              NB_AIRES: c.aires,
              NB_AIRES_NON_RESOLUES: c.nonResolues,
              NB_AIRES_COUVERTES: c.couvertes,
              TAUX_COUVERTURE: resolues > 0 ? c.couvertes / resolues : null,
            }
          : {}),
      },
    };
  });
  return {
    couche: { type: 'FeatureCollection', features },
    localisation: { fiches, rattachees },
  };
}
