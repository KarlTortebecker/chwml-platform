/**
 * Filtres et tri de la liste des ASCp.
 *
 * Un même état sert à trois endroits : l'URL de la liste (lien partageable, et
 * cible des clics du tableau de bord), la requête `GET /ascp`, et le formulaire
 * d'export. Les clés sont donc exactement les paramètres de l'API — le backend
 * rejette (400) tout paramètre inconnu.
 */

export interface FiltresAscp {
  search?: string;
  statut?: string[];
  sexe?: string[];
  region?: string[];
  departement?: string[];
  district?: string[];
  arrondissement?: string[];
  commune?: string[];
  aireSante?: string[];
  ageMin?: number;
  ageMax?: number;
  niveauScolaire?: string[];
  statutMatrimonial?: string[];
  conditionPhysique?: string[];
  categorie?: string[];
  typeContrat?: string[];
  contractualise?: boolean;
  besoinRenforcement?: boolean;
  /** Fiches en attente de validation depuis plus de 10 jours ouvrables. */
  enRetard?: boolean;
  valide?: boolean;
  statutValidation?: string[];
  createdFrom?: string;
  createdTo?: string;
}

export interface NiveauTri {
  cle: string;
  ordre: 'ASC' | 'DESC';
}

/** État complet de la liste : ce que l'export reprend tel quel. */
export interface EtatListe {
  filtres: FiltresAscp;
  tri: NiveauTri[];
}

const CLES_LISTE = [
  'statut', 'sexe', 'region', 'departement', 'district', 'arrondissement',
  'commune', 'aireSante', 'niveauScolaire', 'statutMatrimonial', 'conditionPhysique',
  'categorie', 'typeContrat', 'statutValidation',
] as const;
const CLES_BOOLEENNES = ['contractualise', 'besoinRenforcement', 'valide', 'enRetard'] as const;
const CLES_NOMBRE = ['ageMin', 'ageMax'] as const;
const CLES_TEXTE = ['search', 'createdFrom', 'createdTo'] as const;

/** Critères de tri acceptés par l'API (`tri=region:ASC,…`), dans l'ordre d'affichage. */
export const CRITERES_TRI = [
  'region', 'departement', 'district', 'arrondissement', 'aireSante', 'quartier',
  'nomComplet', 'codeAscp', 'age', 'sexe', 'statut', 'niveauScolaire', 'createdAt',
] as const;

/** Nombre maximal de niveaux de tri cumulés (limite de l'API). */
export const NIVEAUX_TRI_MAX = 4;

/**
 * Tranches d'âge proposées en raccourci. Alignées sur les tranches calculées
 * par `AscpService.stats()` : un clic sur une barre du tableau de bord ouvre la
 * liste avec la même population.
 */
export const TRANCHES_AGE = [
  { cle: 'moins25', min: 0, max: 24 },
  { cle: '25-34', min: 25, max: 34 },
  { cle: '35-44', min: 35, max: 44 },
  { cle: '45-54', min: 45, max: 54 },
  { cle: '55plus', min: 55, max: undefined },
] as const;

export type CleTranche = (typeof TRANCHES_AGE)[number]['cle'];

export function trancheCorrespondante(f: FiltresAscp): CleTranche | undefined {
  return TRANCHES_AGE.find((t) => t.min === f.ageMin && t.max === f.ageMax)?.cle;
}

/** Bornes d'âge d'une tranche, pour filtrer la liste depuis le tableau de bord. */
export function bornesTranche(cle: string): Pick<FiltresAscp, 'ageMin' | 'ageMax'> | undefined {
  const t = TRANCHES_AGE.find((x) => x.cle === cle);
  return t ? { ageMin: t.min, ageMax: t.max } : undefined;
}

const listeDepuis = (brut: string | null): string[] | undefined => {
  const liste = (brut ?? '').split(',').map((v) => v.trim()).filter(Boolean);
  return liste.length ? liste : undefined;
};

export function filtresDepuisParams(sp: URLSearchParams): FiltresAscp {
  const f: Record<string, unknown> = {};
  for (const cle of CLES_TEXTE) {
    const v = sp.get(cle);
    if (v) f[cle] = v;
  }
  for (const cle of CLES_LISTE) {
    const v = listeDepuis(sp.get(cle));
    if (v) f[cle] = v;
  }
  for (const cle of CLES_BOOLEENNES) {
    const v = sp.get(cle);
    if (v === 'true') f[cle] = true;
    else if (v === 'false') f[cle] = false;
  }
  for (const cle of CLES_NOMBRE) {
    const v = sp.get(cle);
    if (v != null && v !== '' && Number.isFinite(Number(v))) f[cle] = Number(v);
  }
  return f as FiltresAscp;
}

/** Paramètres de requête (valeurs déjà sérialisées, les filtres vides sont omis). */
export function filtresVersParams(f: FiltresAscp): Record<string, string> {
  const p: Record<string, string> = {};
  for (const cle of CLES_TEXTE) {
    const v = f[cle];
    if (v) p[cle] = v;
  }
  for (const cle of CLES_LISTE) {
    const v = f[cle];
    if (v?.length) p[cle] = v.join(',');
  }
  for (const cle of CLES_BOOLEENNES) {
    const v = f[cle];
    if (v != null) p[cle] = String(v);
  }
  for (const cle of CLES_NOMBRE) {
    const v = f[cle];
    if (v != null) p[cle] = String(v);
  }
  return p;
}

export function triDepuisParams(sp: URLSearchParams): NiveauTri[] {
  return (sp.get('tri') ?? '')
    .split(',')
    .map((segment) => {
      const [cle, ordre] = segment.split(':');
      return { cle, ordre: ordre === 'DESC' ? ('DESC' as const) : ('ASC' as const) };
    })
    .filter((n) => (CRITERES_TRI as readonly string[]).includes(n.cle))
    .slice(0, NIVEAUX_TRI_MAX);
}

export const triVersParam = (tri: NiveauTri[]): string | undefined =>
  tri.length ? tri.map((n) => `${n.cle}:${n.ordre}`).join(',') : undefined;

/** Paramètres complets (filtres + tri) pour l'URL, la requête liste ou l'export. */
export function etatVersParams(etat: EtatListe): Record<string, string> {
  const tri = triVersParam(etat.tri);
  return { ...filtresVersParams(etat.filtres), ...(tri ? { tri } : {}) };
}

/** Clés de filtre actives, hors recherche libre (elle a son propre champ). */
export function clesActives(f: FiltresAscp): (keyof FiltresAscp)[] {
  const cles = Object.keys(filtresVersParams(f)) as (keyof FiltresAscp)[];
  return cles.filter((c) => c !== 'search');
}

const CLES_AVANCEES: (keyof FiltresAscp)[] = [
  'departement', 'district', 'arrondissement', 'commune', 'aireSante', 'niveauScolaire',
  'statutMatrimonial', 'conditionPhysique', 'categorie', 'typeContrat',
  'contractualise', 'besoinRenforcement', 'valide', 'statutValidation', 'enRetard',
];

/**
 * Filtres actifs qui ne sont pas visibles dans la barre principale (région,
 * sexe, tranche d'âge, statut) : ceux que le panneau « Plus de filtres » doit
 * signaler, et qui l'ouvrent d'office quand on arrive par un lien.
 */
export function nombreFiltresAvances(f: FiltresAscp): number {
  const cles = new Set<string>(clesActives(f));
  let n = CLES_AVANCEES.filter((c) => cles.has(c)).length;
  const aUnAge = f.ageMin != null || f.ageMax != null;
  if (aUnAge && !trancheCorrespondante(f)) n += 1;
  if (f.createdFrom || f.createdTo) n += 1;
  return n;
}
