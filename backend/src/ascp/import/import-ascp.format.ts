import { TypeCategorieAscp } from '../entities/categorie-ascp.entity';
import {
  ConditionPhysique,
  Sexe,
  StatutASC,
  StatutMatrimonial,
} from '../entities/ascp.entity';
import { normaliser } from './import-ascp.normaliser';
import { SectionsImportees, analyserSections } from './import-ascp.sections';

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

/**
 * Intitulés acceptés pour chaque colonne (déjà normalisés par `normaliser`).
 * Ils couvrent le gabarit de la plateforme et l'export de l'outil de collecte
 * de la DOSTS (ODK : `nom_complet`, `CATEGORIE_DASC`, `instanceID`…), pour que la
 * base nettoyée se charge telle qu'elle est livrée.
 *
 * Quand deux colonnes du fichier désignent la même donnée, celle dont l'intitulé
 * vient le plus tôt dans la liste l'emporte (le quartier du domicile avant la
 * localité, par exemple) ; à égalité, la première colonne du fichier.
 */
export const COLONNES = {
  referenceExterne: [
    'reference externe',
    'reference',
    'identifiant source',
    'identifiant externe',
    'id source',
    'matricule',
    // Identifiant de la soumission dans l'outil de collecte : stable d'un export à l'autre.
    'instanceid',
    'instance id',
  ],
  codeAscp: [
    'code asc',
    'code ascp',
    'code agent',
    'identifiant national',
    'identifiant unique',
  ],
  numeroCNI: ['cni', 'numero cni', 'n cni', 'numero de cni'],
  dateDelivranceCNI: [
    'date de delivrance cni',
    'date de delivrance de la cni',
    'date delivrance cni',
  ],
  numeroMinfi: [
    'numero minfi',
    'matricule minfi',
    'minfi',
    'numero identifiant unique minfi',
  ],
  nomComplet: ['nom', 'noms', 'nom complet'],
  prenom: ['prenom', 'prenoms', 'prenom complet'],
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
  telephoneSecondaire: [
    'telephone secondaire',
    'telephone 2',
    'tel 2',
    'telephone secondaire ou dun proche',
  ],
  email: ['email', 'e mail', 'courriel', 'adresse email'],
  villeNaissance: ['ville de naissance', 'lieu de naissance'],
  regionNaissance: ['region de naissance'],
  nomMere: ['nom de la mere', 'nom mere', 'mere'],
  regionOrigineDuPere: [
    'region d origine du pere',
    'region dorigine du pere',
    'region origine du pere',
  ],
  statutMatrimonial: [
    'statut matrimonial',
    'situation matrimoniale',
    'etat civil',
  ],
  nombreEnfants: [
    'nombre d enfants',
    'nombre enfants',
    'enfants',
    'nombre denfants',
  ],
  conditionPhysique: ['condition physique', 'handicap'],
  statutFonctionnel: [
    'statut',
    'statut fonctionnel',
    'statut asc',
    'situation',
    'statut fonctionnel de l asc',
    'statut fonctionel de lasc',
  ],
  dateEffetStatut: ['date effet statut', 'date de statut', 'date du statut'],
  region: ['region'],
  departement: ['departement'],
  district: ['district', 'district de sante', 'ds'],
  arrondissement: ['arrondissement'],
  commune: ['commune'],
  aireSante: ['aire de sante', 'aire sante', 'as'],
  quartier: [
    'quartier',
    'quartier du domicile',
    'village',
    'localite',
    'quartier village',
  ],
  categorie: [
    'categorie',
    'categories',
    'categorie asc',
    'type asc',
    'categorie d asc',
    'categorie dasc',
  ],
  /** Précision de la catégorie « Autre » (« Distributeur communautaire », « ASC »…). */
  autreCategorie: [
    'autre categorie',
    'autre cat asc',
    'autre categorie asc',
    'precision autre categorie',
  ],
  anneeDebut: ['annee de debut', 'annee debut', 'debut categorie'],
  /** Ancienneté en années, convertie en année de début (l'outil de collecte la demande ainsi). */
  anciennete: [
    'anciennete',
    'nombre d annees d anciennete',
    'nombre dannees danciennete dans chacune des categories',
  ],

  // -- Section II : parcours --------------------------------------------------
  niveauScolaire: ['niveau scolaire', 'niveau d etude', 'niveau d etudes'],
  professionPrincipale: ['profession principale', 'profession'],
  lieuTravailPrincipal: ['lieu de travail principal', 'lieu de travail'],
  gpsTravail: [
    'gps du lieu de travail',
    'coordonnees gps du lieu de travail principal',
    'coordonees gps du lieu de travail principal',
  ],
  competencesInformatiques: [
    'competences informatiques',
    'competences',
    'competances',
  ],
  competencesLinguistiques: [
    'competences linguistiques',
    'competences linguistique',
    'competances lingustique',
  ],
  langueLocale: ['langue locale', 'langue locale parlee'],

  // -- Section III : formation ------------------------------------------------
  anneeEnrolement: ['annee d enrolement', 'annee denrolement'],
  formationAvant2020: [
    'modules formation avant 2020',
    'modules recus en formation initiale ou en recyclage avant 2020',
  ],
  formation2020: [
    'modules formation 2020 2021',
    'modules recus en formation initiale ou en recyclage 2020 2021',
  ],
  formation2022: [
    'modules formation 2022 2023',
    'modules recus en formation initiale ou en recyclage 2022 2023',
  ],
  formation2024: [
    'modules formation 2024 2025',
    'modules recus en formation initiale ou en recyclage 2024 2025',
  ],
  recyclageAvant2020: [
    'modules recyclage avant 2020',
    'modules recus en recyclage avant 2020',
  ],
  recyclage2020: [
    'modules recyclage 2020 2021',
    'modules recus en recyclage 2020 2021',
  ],
  recyclage2022: [
    'modules recyclage 2022 2023',
    'modules recus en recyclage 2022 2023',
  ],
  recyclage2024: [
    'modules recyclage 2024 2025',
    'modules recus en recyclage 2024 2025',
  ],

  // -- Section IV : dotations et activités ------------------------------------
  equipements: ['equipements'],
  intrants: [
    'intrants',
    'intrants et medicaments',
    'intrants et medicaments de base fournis a l asc',
    'intrants et medicaments de base fournis a lasc',
  ],
  activitesCuratives: ['activites curatives', 'activites curatives menees'],
  activitesPreventives: [
    'activites preventives',
    'activites preventives menees',
    'activites preventives mennees',
  ],
  activitesPromotionnelles: [
    'activites promotionnelles',
    'activites promotionnelles menees',
    'activites promotionnelles mennees',
  ],
  activitesRehabilitation: [
    'activites de rehabilitation',
    'activites de rehabilitation menees',
    'activites de rehabilitation mennees',
  ],
  activitesRapportage: [
    'activites de rapportage',
    'activites de rapportage menees',
    'activites de rapportage mennees',
  ],
  activitesReference: [
    'activites de reference',
    'activites de reference des cas menees',
    'activites de reference des cas mennees',
  ],
  besoinRenforcement: [
    'besoin de renforcement',
    'besoins en renforcement de capacites',
  ],
  modulesBesoin: ['modules de renforcement souhaites', 'si oui quels modules'],

  // -- Section V : supervision, contrat, difficultés --------------------------
  frequenceSupervision: [
    'frequence de supervision',
    'frequence de la supervision',
  ],
  dateDerniereSupervision: [
    'date de la derniere supervision',
    'date derniere supervision',
  ],
  profilSuperviseur: [
    'profil du superviseur',
    'profil du superviseur de la derniere supervision',
  ],
  entiteSuperviseuse: ['entite superviseuse', 'partenaire superviseur'],
  motivationFinanciere: ['motivation financiere'],
  montantMensuel: ['montant mensuel'],
  contractualise: ['contractualise'],
  organisationContractuelle: [
    'organisation contractuelle',
    'si oui organisation contractuelle',
  ],
  debutPriseEnCharge: [
    'debut de prise en charge',
    'debut de la prise en charge',
  ],
  finContrat: ['fin de contrat', 'fin du contrat'],
  typeContrat: ['type de contrat'],
  difficultes: [
    'difficultes',
    'difficultes rencontrees',
    'difficultes particulieres rencontrees dans l exercice',
    'difficultes particulieres rencontrees dans lexercice',
  ],
  autreDifficulte: ['autre difficulte', 'precision difficulte'],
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
  autreCategorie: 'Autre catégorie (précision)',
  anneeDebut: 'Année de début',
  anciennete: 'Ancienneté',
  dateDelivranceCNI: 'Date de délivrance de la CNI',
  regionNaissance: 'Région de naissance',
  regionOrigineDuPere: 'Région d’origine du père',
  niveauScolaire: 'Niveau scolaire',
  professionPrincipale: 'Profession principale',
  lieuTravailPrincipal: 'Lieu de travail principal',
  gpsTravail: 'GPS du lieu de travail',
  competencesInformatiques: 'Compétences informatiques',
  competencesLinguistiques: 'Compétences linguistiques',
  langueLocale: 'Langue locale',
  anneeEnrolement: 'Année d’enrôlement',
  formationAvant2020: 'Modules formation avant 2020',
  formation2020: 'Modules formation 2020-2021',
  formation2022: 'Modules formation 2022-2023',
  formation2024: 'Modules formation 2024-2025',
  recyclageAvant2020: 'Modules recyclage avant 2020',
  recyclage2020: 'Modules recyclage 2020-2021',
  recyclage2022: 'Modules recyclage 2022-2023',
  recyclage2024: 'Modules recyclage 2024-2025',
  equipements: 'Équipements',
  intrants: 'Intrants',
  activitesCuratives: 'Activités curatives',
  activitesPreventives: 'Activités préventives',
  activitesPromotionnelles: 'Activités promotionnelles',
  activitesRehabilitation: 'Activités de réhabilitation',
  activitesRapportage: 'Activités de rapportage',
  activitesReference: 'Activités de référence',
  besoinRenforcement: 'Besoin de renforcement',
  modulesBesoin: 'Modules de renforcement souhaités',
  frequenceSupervision: 'Fréquence de supervision',
  dateDerniereSupervision: 'Date de la dernière supervision',
  profilSuperviseur: 'Profil du superviseur',
  entiteSuperviseuse: 'Entité superviseuse',
  motivationFinanciere: 'Motivation financière',
  montantMensuel: 'Montant mensuel',
  contractualise: 'Contractualisé',
  organisationContractuelle: 'Organisation contractuelle',
  debutPriseEnCharge: 'Début de prise en charge',
  finContrat: 'Fin de contrat',
  typeContrat: 'Type de contrat',
  difficultes: 'Difficultés',
  autreDifficulte: 'Autre difficulté',
};

/** Colonnes d'identification, dans l'ordre où elles servent à retrouver une fiche. */
export const COLONNE_OBLIGATOIRE: CleColonne = 'nomComplet';

export { normaliser };

/** Intitulé normalisé → clé, et rang de l'intitulé dans la liste de sa clé (priorité). */
const CLE_PAR_INTITULE: Map<string, { cle: CleColonne; rang: number }> =
  new Map(
    (Object.entries(COLONNES) as [CleColonne, readonly string[]][]).flatMap(
      ([cle, intitules]) =>
        intitules.map(
          (i, rang) =>
            [i, { cle, rang }] as [string, { cle: CleColonne; rang: number }],
        ),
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
  // Pour chaque clé, la colonne retenue : intitulé le plus prioritaire, puis la première du fichier.
  const retenue = new Map<CleColonne, { indice: number; rang: number }>();
  const intitules: string[] = [];
  entetes.forEach((entete, i) => {
    const brut = (entete ?? '').trim();
    intitules[i] = brut;
    if (!brut) return;
    const trouve = CLE_PAR_INTITULE.get(normaliser(brut));
    if (!trouve) return;
    const deja = retenue.get(trouve.cle);
    if (!deja || trouve.rang < deja.rang)
      retenue.set(trouve.cle, { indice: i, rang: trouve.rang });
  });
  const parIndice = new Map<number, CleColonne>();
  for (const [cle, { indice }] of retenue) parIndice.set(indice, cle);
  const ignorees = intitules.filter((brut, i) => brut && !parIndice.has(i));
  const reconnues = [...parIndice.keys()]
    .sort((a, b) => a - b)
    .map((i) => parIndice.get(i) as CleColonne);
  return { parIndice, reconnues, ignorees };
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
  'veuf ve': StatutMatrimonial.VEUF,
  'veuf veuve': StatutMatrimonial.VEUF,
};

const STATUTS: Record<string, StatutASC> = {
  actif: StatutASC.ACTIF,
  active: StatutASC.ACTIF,
  inactif: StatutASC.INACTIF,
  inactive: StatutASC.INACTIF,
  'non actif': StatutASC.INACTIF,
  'non active': StatutASC.INACTIF,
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
  'pair educateur': TypeCategorieAscp.PERE_EDUCATEUR,
  'pairs educateurs': TypeCategorieAscp.PERE_EDUCATEUR,
  // anciens intitulés, encore présents dans les fichiers en circulation
  'pere educateur': TypeCategorieAscp.PERE_EDUCATEUR,
  'peres educateurs': TypeCategorieAscp.PERE_EDUCATEUR,
  'mere mentor': TypeCategorieAscp.MERE_NAVIGATEUR,
  'meres mentors': TypeCategorieAscp.MERE_NAVIGATEUR,
  'mere navigatrice': TypeCategorieAscp.MERE_NAVIGATEUR,
  'mere navigateur': TypeCategorieAscp.MERE_NAVIGATEUR,
  'meres navigatrices': TypeCategorieAscp.MERE_NAVIGATEUR,
  'relais communautaire': TypeCategorieAscp.RELAIS_COMMUNAUTAIRE,
  relais: TypeCategorieAscp.RELAIS_COMMUNAUTAIRE,
  'distributeur communautaire': TypeCategorieAscp.DISTRIBUTEUR_COMMUNAUTAIRE,
  'distributeurs communautaires': TypeCategorieAscp.DISTRIBUTEUR_COMMUNAUTAIRE,
  'mentor communautaire tb': TypeCategorieAscp.MENTOR_COMMUNAUTAIRE_TB,
  'mentors communautaires tb': TypeCategorieAscp.MENTOR_COMMUNAUTAIRE_TB,
  'papa champion': TypeCategorieAscp.PAPA_CHAMPION,
  'papas champions': TypeCategorieAscp.PAPA_CHAMPION,
  autre: TypeCategorieAscp.AUTRE,
  autres: TypeCategorieAscp.AUTRE,
  other: TypeCategorieAscp.AUTRE,
};

/** Les dix régions, pour écrire la région de naissance comme le formulaire de saisie. */
const REGIONS = [
  'Adamaoua',
  'Centre',
  'Est',
  'Extrême-Nord',
  'Littoral',
  'Nord',
  'Nord-Ouest',
  'Ouest',
  'Sud',
  'Sud-Ouest',
];
const REGION_PAR_CLE = new Map(REGIONS.map((r) => [normaliser(r), r]));

/**
 * CNI de remplissage relevées dans la base de la DOSTS : « Kit 248 » (numéro du
 * kit de l'agent), « 000000000 »… Partagées par des milliers de lignes, elles
 * ne désignent personne : on les écarte au lieu de rejeter l'agent.
 */
export function cniFictive(cni: string): boolean {
  const n = normaliser(cni).replace(/ /g, '');
  return (
    n.length < 5 ||
    /^kit\d*$/.test(n) ||
    /^0+$/.test(n) ||
    /^(.)\1+$/.test(n) ||
    ['neant', 'aucun', 'aucune', 'na', 'nd', 'inconnu', 'pasdecni'].includes(n)
  );
}

/**
 * Précisions de « Autre » qui désignent en réalité une catégorie que nous avons : l'outil de
 * collecte de la DOSTS n'a pas ces choix dans sa liste, la saisie les range sous « Autre »
 * et l'agent les écrit en clair (« Distributeur communautaire », 2 100 agents dans la v2).
 * Seules les écritures sans ambiguïté sont reprises : « ASC », « DC » ou « Mobidist »
 * restent « Autre », précision gardée, en attendant la décision de la DOSTS.
 */
const PRECISIONS_CONNUES: Record<string, TypeCategorieAscp> = {
  'distributeur communautaire': TypeCategorieAscp.DISTRIBUTEUR_COMMUNAUTAIRE,
  'distributeurs communautaires': TypeCategorieAscp.DISTRIBUTEUR_COMMUNAUTAIRE,
  'mentor communautaire tb': TypeCategorieAscp.MENTOR_COMMUNAUTAIRE_TB,
  'mentors communautaires tb': TypeCategorieAscp.MENTOR_COMMUNAUTAIRE_TB,
  'papa champion': TypeCategorieAscp.PAPA_CHAMPION,
  'papas champions': TypeCategorieAscp.PAPA_CHAMPION,
};

/**
 * Catégories d'une cellule : une ou plusieurs, séparées par « ; », « , », « / »
 * ou « | » ; l'outil de collecte les sépare par des espaces (`ASCp
 * RELAIS_COMMUNAUTAIRE`). Une réponse hors liste devient « Autre » avec un
 * avertissement : on ne rejette pas un agent pour l'intitulé de sa catégorie.
 * « Autre » garde sa précision (colonne dédiée, ou l'intitulé inconnu) ; si elle désigne une
 * catégorie connue sans ambiguïté, c'est cette catégorie qui est retenue.
 */
function lireCategories(
  brut: string,
  avertissements: string[],
  precision?: string,
): { type: TypeCategorieAscp; precisionAutre?: string }[] {
  const types: TypeCategorieAscp[] = [];
  const inconnus: string[] = [];
  for (const part of brut.split(/[;,/|]/)) {
    const t = texte(part);
    if (!t) continue;
    const entiere = CATEGORIES[normaliser(t)];
    if (entiere) {
      types.push(entiere);
      continue;
    }
    const mots = t.split(/\s+/).map((m) => CATEGORIES[normaliser(m)]);
    if (mots.length > 1 && mots.every(Boolean)) {
      types.push(...mots);
      continue;
    }
    avertissements.push(`Catégorie « ${t} » enregistrée comme « Autre »`);
    inconnus.push(t);
    types.push(TypeCategorieAscp.AUTRE);
  }

  const uniques = [...new Set(types)];
  if (!uniques.includes(TypeCategorieAscp.AUTRE)) {
    return uniques.map((type) => ({ type }));
  }
  const dite = precision?.trim() || inconnus.join(' / ') || undefined;
  const connue = dite ? PRECISIONS_CONNUES[normaliser(dite)] : undefined;
  const sortie: { type: TypeCategorieAscp; precisionAutre?: string }[] = [];
  for (const type of uniques) {
    if (type !== TypeCategorieAscp.AUTRE) sortie.push({ type });
    else if (connue) sortie.push({ type: connue });
    else
      sortie.push({
        type,
        ...(dite ? { precisionAutre: dite.slice(0, 200) } : {}),
      });
  }
  // Une même catégorie ne se répète pas (« Autre » lu comme une catégorie déjà présente).
  return sortie.filter(
    (c, i) => sortie.findIndex((d) => d.type === c.type) === i,
  );
}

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
  categories?: {
    type: TypeCategorieAscp;
    anneeDebut?: string;
    precisionAutre?: string;
  }[];
  /** Sections II à V, quand le fichier les porte (export de l'outil de collecte). */
  sections?: SectionsImportees;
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

  const cni = texte(valeurs.numeroCNI);
  if (cni !== undefined) {
    if (cniFictive(cni))
      avertissements.push(
        `CNI « ${cni} » non enregistrée : valeur de remplissage`,
      );
    else champs.numeroCNI = cni;
  }

  // Champs secondaires : une valeur illisible est écartée avec un avertissement, l'agent est repris.
  const delivrance = lireDate(valeurs.dateDelivranceCNI);
  if (delivrance === null)
    avertissements.push(
      `Date de délivrance de la CNI ignorée : « ${texte(valeurs.dateDelivranceCNI)} »`,
    );
  else if (delivrance !== undefined && champs.numeroCNI !== undefined)
    champs.dateDelivranceCNI = delivrance;
  // Une date de délivrance sans CNI ne désigne rien : la base de la DOSTS (v2) a vidé les CNI de
  // remplissage mais gardé leur date (10 246 lignes, 2020 à 2024), qui n'est elle-même qu'un remplissage.

  for (const cle of ['regionNaissance', 'regionOrigineDuPere'] as const) {
    const t = texte(valeurs[cle]);
    if (t) champs[cle] = REGION_PAR_CLE.get(normaliser(t)) ?? t;
  }

  const email = texte(valeurs.email);
  if (email !== undefined) {
    if (COURRIEL.test(email)) champs.email = email.toLowerCase();
    else avertissements.push(`Courriel ignoré, invalide : « ${email} »`);
  }

  const enfants = texte(valeurs.nombreEnfants);
  if (enfants !== undefined) {
    if (/^\d{1,2}$/.test(enfants)) champs.nombreEnfants = Number(enfants);
    else avertissements.push(`Nombre d’enfants ignoré : « ${enfants} »`);
  }

  if (champs.nomComplet === undefined) erreurs.push('Nom absent');

  const telephone = champs.telephone as string | undefined;
  if (telephone && telephone.replace(/\D/g, '').length < 8)
    avertissements.push(`Téléphone peu plausible : « ${telephone} »`);

  let categories: FicheImportee['categories'];
  const brutCategorie = texte(valeurs.categorie);
  if (brutCategorie) {
    let annee = lireAnnee(valeurs.anneeDebut);
    if (annee === null)
      erreurs.push(
        `Année de début illisible : « ${texte(valeurs.anneeDebut)} »`,
      );
    // Ancienneté (en années) quand le fichier ne donne pas l'année de début.
    const anciennete = texte(valeurs.anciennete);
    if (annee === undefined && anciennete !== undefined) {
      if (/^\d{1,2}$/.test(anciennete))
        annee = `${new Date().getUTCFullYear() - Number(anciennete)}-01-01`;
      else avertissements.push(`Ancienneté ignorée : « ${anciennete} »`);
    }
    categories = lireCategories(
      brutCategorie,
      avertissements,
      texte(valeurs.autreCategorie),
    ).map((c) => ({
      ...c,
      ...(annee ? { anneeDebut: annee } : {}),
    }));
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
      sections: analyserSections(valeurs, avertissements),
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
