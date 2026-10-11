import { TypeCategorieAscp } from '../entities/categorie-ascp.entity';
import {
  ConditionPhysique,
  Sexe,
  StatutASC,
  StatutMatrimonial,
} from '../entities/ascp.entity';

/**
 * Lecture d'un fichier d'agents (CSV ou Excel) : reconnaissance des colonnes et
 * conversion des valeurs. Module pur, sans accès base : tout ce qui dépend du
 * référentiel (géographie, fiches existantes) est traité par le service.
 *
 * Les colonnes sont reconnues par leur intitulé, sans tenir compte de la casse,
 * des accents ni de la ponctuation, pour qu'un fichier de la DOSTS puisse être
 * chargé sans que l'on renomme ses en-têtes à la main.
 */

export type Cellule = string | number | boolean | Date | null | undefined;

/** Intitulés acceptés pour chaque colonne (déjà normalisés par `normaliser`). */
export const COLONNES = {
  referenceExterne: [
    'reference externe',
    'reference',
    'identifiant source',
    'identifiant externe',
    'id source',
    'matricule',
  ],
  codeAscp: [
    'code asc',
    'code ascp',
    'code agent',
    'identifiant national',
    'identifiant unique',
  ],
  numeroCNI: ['cni', 'numero cni', 'n cni', 'numero de cni'],
  numeroMinfi: ['numero minfi', 'matricule minfi', 'minfi'],
  nomComplet: ['nom', 'noms', 'nom complet'],
  prenom: ['prenom', 'prenoms'],
  petitNomLocal: ['petit nom', 'petit nom local', 'surnom'],
  dateNaissance: ['date de naissance', 'date naissance', 'naissance'],
  sexe: ['sexe', 'genre'],
  telephone: [
    'telephone',
    'tel',
    'phone',
    'numero de telephone',
    'telephone principal',
    'contact',
  ],
  telephoneSecondaire: ['telephone secondaire', 'telephone 2', 'tel 2'],
  email: ['email', 'e mail', 'courriel', 'adresse email'],
  villeNaissance: ['ville de naissance', 'lieu de naissance'],
  nomMere: ['nom de la mere', 'nom mere', 'mere'],
  statutMatrimonial: [
    'statut matrimonial',
    'situation matrimoniale',
    'etat civil',
  ],
  nombreEnfants: ['nombre d enfants', 'nombre enfants', 'enfants'],
  conditionPhysique: ['condition physique', 'handicap'],
  statutFonctionnel: [
    'statut',
    'statut fonctionnel',
    'statut asc',
    'situation',
  ],
  dateEffetStatut: ['date effet statut', 'date de statut', 'date du statut'],
  region: ['region'],
  departement: ['departement'],
  district: ['district', 'district de sante', 'ds'],
  arrondissement: ['arrondissement'],
  commune: ['commune'],
  aireSante: ['aire de sante', 'aire sante', 'as'],
  quartier: ['quartier', 'village', 'localite', 'quartier village'],
  categorie: ['categorie', 'categories', 'categorie asc', 'type asc'],
  anneeDebut: ['annee de debut', 'annee debut', 'debut categorie'],
} as const;

export type CleColonne = keyof typeof COLONNES;

/** En-têtes du gabarit à télécharger : les intitulés que l'on attend voir dans un fichier. */
export const LIBELLES_GABARIT: Record<CleColonne, string> = {
  referenceExterne: 'Référence externe',
  codeAscp: 'Identifiant national',
  numeroCNI: 'CNI',
  numeroMinfi: 'Numéro MINFI',
  nomComplet: 'Nom',
  prenom: 'Prénom',
  petitNomLocal: 'Petit nom',
  dateNaissance: 'Date de naissance',
  sexe: 'Sexe',
  telephone: 'Téléphone',
  telephoneSecondaire: 'Téléphone secondaire',
  email: 'Courriel',
  villeNaissance: 'Ville de naissance',
  nomMere: 'Nom de la mère',
  statutMatrimonial: 'Statut matrimonial',
  nombreEnfants: "Nombre d'enfants",
  conditionPhysique: 'Condition physique',
  statutFonctionnel: 'Statut',
  dateEffetStatut: "Date d'effet du statut",
  region: 'Région',
  departement: 'Département',
  district: 'District',
  arrondissement: 'Arrondissement',
  aireSante: 'Aire de santé',
  commune: 'Commune',
  quartier: 'Quartier',
  categorie: 'Catégorie',
  anneeDebut: 'Année de début',
};

/** Colonnes d'identification, dans l'ordre où elles servent à retrouver une fiche. */
export const COLONNE_OBLIGATOIRE: CleColonne = 'nomComplet';

/** Sans accents, en minuscules, la ponctuation devenant un espace. */
export function normaliser(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const CLE_PAR_INTITULE: Map<string, CleColonne> = new Map(
  (Object.entries(COLONNES) as [CleColonne, readonly string[]][]).flatMap(
    ([cle, intitules]) =>
      intitules.map((i) => [i, cle] as [string, CleColonne]),
  ),
);

export interface ColonnesReconnues {
  /** Indice de colonne → clé reconnue. */
  parIndice: Map<number, CleColonne>;
  reconnues: CleColonne[];
  /** Intitulés du fichier que l'on n'a pas su rattacher (ignorés, signalés). */
  ignorees: string[];
}

export function reconnaitreColonnes(entetes: string[]): ColonnesReconnues {
  const parIndice = new Map<number, CleColonne>();
  const vues = new Set<CleColonne>();
  const ignorees: string[] = [];
  entetes.forEach((entete, i) => {
    const brut = (entete ?? '').trim();
    if (!brut) return;
    const cle = CLE_PAR_INTITULE.get(normaliser(brut));
    // Deux colonnes pour la même donnée : la première fait foi.
    if (cle && !vues.has(cle)) {
      vues.add(cle);
      parIndice.set(i, cle);
    } else {
      ignorees.push(brut);
    }
  });
  return { parIndice, reconnues: [...vues], ignorees };
}

// ---------------------------------------------------------------------------
// Valeurs
// ---------------------------------------------------------------------------

export function texte(cellule: Cellule): string | undefined {
  if (cellule === null || cellule === undefined) return undefined;
  if (cellule instanceof Date) return cellule.toISOString();
  const t = String(cellule).replace(/\s+/g, ' ').trim();
  return t === '' ? undefined : t;
}

function jourValide(a: number, m: number, j: number): string | null {
  if (a < 1900 || a > 2100 || m < 1 || m > 12 || j < 1 || j > 31) return null;
  const d = new Date(Date.UTC(a, m - 1, j));
  if (d.getUTCFullYear() !== a || d.getUTCMonth() !== m - 1) return null;
  return d.toISOString().slice(0, 10);
}

/**
 * Date en `AAAA-MM-JJ`. Accepte une date Excel, `AAAA-MM-JJ`, `JJ/MM/AAAA`,
 * `JJ-MM-AAAA` et `JJ.MM.AAAA` (l'ordre jour-mois est celui du Cameroun).
 * `undefined` : cellule vide ; `null` : valeur non reconnue.
 */
export function lireDate(cellule: Cellule): string | null | undefined {
  if (cellule === null || cellule === undefined) return undefined;
  if (cellule instanceof Date) {
    return Number.isNaN(cellule.getTime())
      ? null
      : jourValide(
          cellule.getUTCFullYear(),
          cellule.getUTCMonth() + 1,
          cellule.getUTCDate(),
        );
  }
  const t = texte(cellule);
  if (!t) return undefined;
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/.exec(t);
  if (m) return jourValide(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/.exec(t);
  if (m) return jourValide(+m[3], +m[2], +m[1]);
  return null;
}

/** Année `AAAA` seule, pour les colonnes « année de début ». */
function lireAnnee(cellule: Cellule): string | null | undefined {
  const t = texte(cellule);
  if (!t) return undefined;
  const m = /^(\d{4})$/.exec(t);
  if (m) return jourValide(+m[1], 1, 1);
  return lireDate(cellule);
}

const SEXES: Record<string, Sexe> = {
  m: Sexe.MASCULIN,
  h: Sexe.MASCULIN,
  masculin: Sexe.MASCULIN,
  homme: Sexe.MASCULIN,
  f: Sexe.FEMININ,
  feminin: Sexe.FEMININ,
  femme: Sexe.FEMININ,
};

const STATUTS_MATRIMONIAUX: Record<string, StatutMatrimonial> = {
  celibataire: StatutMatrimonial.CELIBATAIRE,
  marie: StatutMatrimonial.MARIE,
  mariee: StatutMatrimonial.MARIE,
  'mariage coutumier': StatutMatrimonial.MARIAGE_COUTUMIER,
  coutumier: StatutMatrimonial.MARIAGE_COUTUMIER,
  'union libre': StatutMatrimonial.UNION_LIBRE,
  concubinage: StatutMatrimonial.UNION_LIBRE,
  divorce: StatutMatrimonial.DIVORCE,
  divorcee: StatutMatrimonial.DIVORCE,
  separe: StatutMatrimonial.SEPARE,
  separee: StatutMatrimonial.SEPARE,
  veuf: StatutMatrimonial.VEUF,
  veuve: StatutMatrimonial.VEUF,
};

const STATUTS: Record<string, StatutASC> = {
  actif: StatutASC.ACTIF,
  active: StatutASC.ACTIF,
  inactif: StatutASC.INACTIF,
  inactive: StatutASC.INACTIF,
  decede: StatutASC.DECEDE,
  decedee: StatutASC.DECEDE,
};

const CONDITIONS: Record<string, ConditionPhysique> = {
  normal: ConditionPhysique.NORMAL,
  normale: ConditionPhysique.NORMAL,
  non: ConditionPhysique.NORMAL,
  handicape: ConditionPhysique.HANDICAPE,
  handicapee: ConditionPhysique.HANDICAPE,
  oui: ConditionPhysique.HANDICAPE,
};

export const CATEGORIES: Record<string, TypeCategorieAscp> = {
  ascp: TypeCategorieAscp.ASCP,
  asc: TypeCategorieAscp.ASCP,
  accra: TypeCategorieAscp.ACCRA,
  aps: TypeCategorieAscp.APS,
  'pere educateur': TypeCategorieAscp.PERE_EDUCATEUR,
  'peres educateurs': TypeCategorieAscp.PERE_EDUCATEUR,
  'mere navigatrice': TypeCategorieAscp.MERE_NAVIGATEUR,
  'mere navigateur': TypeCategorieAscp.MERE_NAVIGATEUR,
  'meres navigatrices': TypeCategorieAscp.MERE_NAVIGATEUR,
  'relais communautaire': TypeCategorieAscp.RELAIS_COMMUNAUTAIRE,
  relais: TypeCategorieAscp.RELAIS_COMMUNAUTAIRE,
  autre: TypeCategorieAscp.AUTRE,
  autres: TypeCategorieAscp.AUTRE,
};

function enumerer<T>(
  cellule: Cellule,
  table: Record<string, T>,
): T | null | undefined {
  const t = texte(cellule);
  if (!t) return undefined;
  return table[normaliser(t)] ?? null;
}

const COURRIEL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ---------------------------------------------------------------------------
// Ligne
// ---------------------------------------------------------------------------

export interface FicheImportee {
  referenceExterne?: string;
  /** Identifiant national déjà attribué : sert à retrouver la fiche, jamais écrit. */
  codeAscp?: string;
  /** Champs scalaires de la fiche (même noms que CreateAscpDto). */
  champs: Record<string, unknown>;
  geo: {
    region?: string;
    departement?: string;
    district?: string;
    arrondissement?: string;
    commune?: string;
    aireSante?: string;
    quartier?: string;
  };
  categories?: { type: TypeCategorieAscp; anneeDebut?: string }[];
}

export interface LigneAnalysee {
  /** Numéro de ligne dans le fichier, en-tête comprise (la première fiche est la ligne 2). */
  numero: number;
  fiche: FicheImportee;
  erreurs: string[];
  avertissements: string[];
}

export type ValeursLigne = Partial<Record<CleColonne, Cellule>>;

export function analyserLigne(
  numero: number,
  valeurs: ValeursLigne,
): LigneAnalysee {
  const erreurs: string[] = [];
  const avertissements: string[] = [];
  const champs: Record<string, unknown> = {};

  const poser = (cle: CleColonne, nom = cle as string) => {
    const t = texte(valeurs[cle]);
    if (t !== undefined) champs[nom] = t;
  };
  const poserDate = (cle: CleColonne, libelle: string) => {
    const d = lireDate(valeurs[cle]);
    if (d === null)
      erreurs.push(`${libelle} illisible : « ${texte(valeurs[cle])} »`);
    else if (d !== undefined) champs[cle] = d;
  };
  const poserEnum = <T>(
    cle: CleColonne,
    table: Record<string, T>,
    libelle: string,
  ) => {
    const v = enumerer(valeurs[cle], table);
    if (v === null)
      erreurs.push(`${libelle} non reconnu : « ${texte(valeurs[cle])} »`);
    else if (v !== undefined) champs[cle] = v;
  };

  poser('numeroCNI');
  poser('numeroMinfi');
  poser('nomComplet');
  poser('prenom');
  poser('petitNomLocal');
  poser('telephone');
  poser('telephoneSecondaire');
  poser('villeNaissance');
  poser('nomMere');
  poserDate('dateNaissance', 'Date de naissance');
  poserDate('dateEffetStatut', 'Date d’effet du statut');
  poserEnum('sexe', SEXES, 'Sexe');
  poserEnum('statutMatrimonial', STATUTS_MATRIMONIAUX, 'Statut matrimonial');
  poserEnum('statutFonctionnel', STATUTS, 'Statut');
  poserEnum('conditionPhysique', CONDITIONS, 'Condition physique');

  const email = texte(valeurs.email);
  if (email !== undefined) {
    if (COURRIEL.test(email)) champs.email = email.toLowerCase();
    else erreurs.push(`Courriel invalide : « ${email} »`);
  }

  const enfants = texte(valeurs.nombreEnfants);
  if (enfants !== undefined) {
    if (/^\d{1,2}$/.test(enfants)) champs.nombreEnfants = Number(enfants);
    else erreurs.push(`Nombre d’enfants invalide : « ${enfants} »`);
  }

  if (champs.nomComplet === undefined) erreurs.push('Nom absent');

  const telephone = champs.telephone as string | undefined;
  if (telephone && telephone.replace(/\D/g, '').length < 8)
    avertissements.push(`Téléphone peu plausible : « ${telephone} »`);

  // Catégories : une ou plusieurs, séparées par « ; », « , », « / » ou « | ».
  let categories: FicheImportee['categories'];
  const brutCategorie = texte(valeurs.categorie);
  if (brutCategorie) {
    const annee = lireAnnee(valeurs.anneeDebut);
    if (annee === null)
      erreurs.push(
        `Année de début illisible : « ${texte(valeurs.anneeDebut)} »`,
      );
    const vues = new Set<TypeCategorieAscp>();
    categories = [];
    for (const part of brutCategorie.split(/[;,/|]/)) {
      const t = texte(part);
      if (!t) continue;
      const type = CATEGORIES[normaliser(t)];
      if (!type) {
        erreurs.push(`Catégorie non reconnue : « ${t} »`);
        continue;
      }
      if (vues.has(type)) continue;
      vues.add(type);
      categories.push({ type, ...(annee ? { anneeDebut: annee } : {}) });
    }
  }

  return {
    numero,
    fiche: {
      referenceExterne: texte(valeurs.referenceExterne),
      codeAscp: texte(valeurs.codeAscp),
      champs,
      geo: {
        region: texte(valeurs.region),
        departement: texte(valeurs.departement),
        district: texte(valeurs.district),
        arrondissement: texte(valeurs.arrondissement),
        commune: texte(valeurs.commune),
        aireSante: texte(valeurs.aireSante),
        quartier: texte(valeurs.quartier),
      },
      categories: categories?.length ? categories : undefined,
    },
    erreurs,
    avertissements,
  };
}

/**
 * Clé de secours pour retrouver un agent quand le fichier n'a ni référence, ni
 * identifiant national, ni CNI : nom, prénom et date de naissance, normalisés.
 * `null` si l'une des trois informations manque (on ne devine pas).
 */
export function cleIdentite(
  nom: unknown,
  prenom: unknown,
  dateNaissance: unknown,
): string | null {
  if (
    typeof nom !== 'string' ||
    typeof prenom !== 'string' ||
    typeof dateNaissance !== 'string'
  )
    return null;
  const n = normaliser(nom);
  const p = normaliser(prenom);
  if (!n || !p || !dateNaissance) return null;
  return `${n}|${p}|${dateNaissance}`;
}
