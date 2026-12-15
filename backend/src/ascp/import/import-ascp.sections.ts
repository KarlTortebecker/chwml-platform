import { TypeActivite } from '../entities/activite.entity';
import { NiveauScolaire } from '../entities/background-professionnel.embeddable';
import { TypeContrat } from '../entities/contrat.entity';
import { ORGANISATIONS_CONTRACTUELLES } from '../../formulaire/organisations-contractuelles';
import { normaliser } from './import-ascp.normaliser';
import type { Cellule, ValeursLigne } from './import-ascp.format';

/**
 * Sections II à V de la fiche (parcours, formation, dotations, activités,
 * supervision, contrat, difficultés) lues depuis un fichier d'import.
 *
 * Le format de référence est l'export de l'outil de collecte de la DOSTS (ODK) :
 * une colonne par question, les choix multiples séparés par des espaces et
 * écrits en codes (`Sante_de_lenfant_et_vaccination`). Les mêmes colonnes
 * remplies à la main (libellés séparés par « ; ») sont aussi acceptées.
 *
 * Module pur : les modules de formation et les ressources sont rapprochés du
 * catalogue par le service (`Catalogue`), qui seul connaît la base.
 */

// ---------------------------------------------------------------------------
// Libellés
// ---------------------------------------------------------------------------

/** Clé de rapprochement : sans accents, ponctuation ni espaces, chaque mot au singulier. */
export function cleCompacte(texte: string): string {
  return normaliser(texte)
    .split(' ')
    .map((mot) => (mot.length > 3 ? mot.replace(/s$/, '') : mot))
    .join('');
}

/**
 * Codes de l'outil de collecte qui ne se ramènent pas d'eux-mêmes au libellé du
 * cahier des charges (fautes de frappe du formulaire, formulations voisines).
 */
const ALIAS_LIBELLES = new Map<string, string>(
  (
    [
      ['Prevention_de_la_covid_18', 'Prévention de la Covid-19'],
      [
        'Depistage_des_maladies_chroniques_hypertension_diabetes',
        'Dépistage des maladies chroniques en communauté, hypertension et diabète',
      ],
      ['Piles_alcalines_pairs_de_piles', 'Piles alcalines (paires de piles)'],
      ['Autre', 'Autres (à préciser)'],
    ] as const
  ).map(([code, libelle]) => [cleCompacte(code), libelle]),
);

/** Rapproche des codes ou libellés d'un catalogue (modules, ressources, listes fermées). */
export class Catalogue {
  private readonly parCle = new Map<string, string>();

  constructor(libelles: readonly string[]) {
    for (const l of libelles) this.parCle.set(cleCompacte(l), l);
  }

  trouver(code: string): string | undefined {
    const cle = cleCompacte(code);
    const direct = this.parCle.get(cle);
    if (direct) return direct;
    const alias = ALIAS_LIBELLES.get(cle);
    return alias && this.parCle.has(cleCompacte(alias)) ? alias : undefined;
  }
}

/** Réponses « rien » d'une question à choix multiples : elles n'apportent aucune ligne. */
const AUCUN = new Set([
  'aucun',
  'aucune',
  'aucunedifficulte',
  'aucunecompetenceti',
  'none',
]);

/** Un code d'outil de collecte devenu lisible : `Sante_du_nouveau_ne` → « Sante du nouveau ne ». */
function lisible(code: string): string {
  const t = code.replace(/_+/g, ' ').replace(/\s+/g, ' ').trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function texte(cellule: Cellule): string | undefined {
  if (cellule === null || cellule === undefined) return undefined;
  if (cellule instanceof Date) return cellule.toISOString();
  const t = String(cellule).replace(/\s+/g, ' ').trim();
  return t === '' ? undefined : t;
}

type Trouver = (code: string) => string | undefined;

/**
 * Une réponse : entière si la liste la connaît (« Bics bleus » saisi à la main),
 * sinon un choix par mot — l'outil de collecte sépare ses codes par des espaces
 * (`SRO Zinc Amoxicilline`, `Bic_bleus Thermometre`).
 */
export function eclater(partie: string, trouver: Trouver): string[] {
  const p = partie.trim();
  if (!p) return [];
  const morceaux = trouver(p) || !/\s/.test(p) ? [p] : p.split(/\s+/);
  return morceaux
    .map((m) => m.replace(/_+$/, ''))
    .filter((m) => m && !AUCUN.has(cleCompacte(m)));
}

/**
 * Choix d'une question à choix multiples. Saisie manuelle : libellés séparés
 * par « ; » ou « | ». Export de l'outil de collecte : codes séparés par des
 * espaces, un code pouvant être coupé par un retour à la ligne après un « _ ».
 * Sans `trouver`, les réponses sont rendues telles quelles (sans couper aux
 * espaces) : le service les éclate avec le catalogue en base.
 */
export function choix(cellule: Cellule, trouver?: Trouver): string[] {
  if (cellule === null || cellule === undefined) return [];
  const t = String(cellule)
    .replace(/_\s*[\r\n]+\s*/g, '_')
    .replace(/\s+/g, ' ')
    .trim();
  if (!t) return [];
  const resultat = new Set<string>();
  for (const partie of t.split(/[;|]/)) {
    const morceaux = trouver
      ? eclater(partie, trouver)
      : [partie.trim()].filter((m) => m && !AUCUN.has(cleCompacte(m)));
    for (const m of morceaux) resultat.add(m);
  }
  return [...resultat];
}

function ouiNon(cellule: Cellule): boolean | null | undefined {
  const t = texte(cellule);
  if (!t) return undefined;
  const n = normaliser(t);
  if (['yes', 'oui', 'o', 'y', 'true', 'vrai', '1'].includes(n)) return true;
  if (['no', 'non', 'n', 'false', 'faux', '0'].includes(n)) return false;
  return null;
}

/** Date `AAAA-MM-JJ` d'un export (texte ISO ou date Excel) ; `null` si illisible. */
function dateIso(cellule: Cellule): string | null | undefined {
  if (cellule === null || cellule === undefined) return undefined;
  if (cellule instanceof Date)
    return Number.isNaN(cellule.getTime())
      ? null
      : cellule.toISOString().slice(0, 10);
  const t = texte(cellule);
  if (!t) return undefined;
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return null;
}

/** Coordonnées GPS d'un export : « lat lng [altitude précision] », limitées au Cameroun. */
export function point(
  cellule: Cellule,
): { lat: number; lng: number } | null | undefined {
  const t = texte(cellule);
  if (!t) return undefined;
  const [lat, lng] = t.split(/[\s,;]+/).map(Number);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  // Cadre du Cameroun, avec une marge : au-delà, la saisie est fausse (lat/lng inversées, 0,0…).
  if (lat < 1.5 || lat > 13.2 || lng < 8.3 || lng > 16.3) return null;
  return { lat, lng };
}

// ---------------------------------------------------------------------------
// Listes fermées
// ---------------------------------------------------------------------------

const NIVEAUX: Record<string, NiveauScolaire> = {
  nonscolarise: NiveauScolaire.NON_SCOLARISE,
  cepe: NiveauScolaire.CEPE,
  bepc: NiveauScolaire.BEPC,
  probatoire: NiveauScolaire.PROBATOIRE,
  baccalaureat: NiveauScolaire.BACCALAUREAT,
  bac: NiveauScolaire.BACCALAUREAT,
  bts: NiveauScolaire.BTS,
  licence: NiveauScolaire.LICENCE,
  maitrise: NiveauScolaire.MAITRISE,
  master: NiveauScolaire.MAITRISE,
  doctorat: NiveauScolaire.DOCTORAT,
};

/** Libellés du formulaire de saisie (frontend, `form.background`). */
const COMPETENCES_INFORMATIQUES = new Catalogue([
  "Manipuler l'outil informatique",
  'Maîtrise des applications de collecte des données',
]);
const COMPETENCES_LINGUISTIQUES = new Catalogue([
  'Lire le français',
  'Écrire le français',
  'Parler le français',
  "Lire l'anglais",
  "Écrire l'anglais",
  "Parler l'anglais",
  'Parler la langue locale',
]);

/**
 * Activités : libellés du formulaire de saisie (`form.suivi.activites`),
 * complétés des choix propres à l'outil de collecte. Le type vient de la
 * colonne du fichier (activités curatives, préventives…), pas du libellé.
 */
const ACTIVITES = new Catalogue([
  'Prise en charge communautaire du paludisme',
  'Diarrhée',
  'Prise en charge des maladies respiratoires',
  'Lutte contre la tuberculose en communauté',
  'Lutte contre le VIH en communauté',
  'Lutte contre les IST en communauté',
  'Santé du nouveau-né',
  'Nutrition',
  "Santé de l'enfant et vaccination",
  'Violences basées sur le genre et violences sur les enfants, prévention du harcèlement, exploitation et abus sexuels',
  'Prévention de la Covid-19',
  'Dépistage des maladies chroniques en communauté, hypertension et diabète',
  'Communication pour le changement social et comportemental',
  'WASH',
  'Soins mère kangourou en communauté',
  'Égalité de genre et droits humains',
  'Réinsertion des anciens malades atteints de TB',
  'Enregistrement des naissances',
  'Surveillance des décès maternels, périnatals et ripostes en communauté',
  'Surveillance à base communautaire',
  'Gestion des approvisionnements de stocks des médicaments et intrants',
  'Référence des cas présentant des signes de gravité',
  'Référence des cas graves de paludisme',
  'Dépistage communautaire de la malnutrition',
  'Dispensation communautaire des ARV',
  'Dispensation communautaire des aliments thérapeutiques',
  'Autres (à préciser)',
  'Autres',
]);

const DIFFICULTES = new Catalogue([
  'Motivation insuffisante',
  'Insuffisance de matériel',
  'Rupture des stocks',
  'Manque de moyen de locomotion',
  'Barrière linguistique',
  'Rejet de la communauté',
  'Faible taux de couverture par rapport aux objectifs',
  'Autres (à préciser)',
]);

const FREQUENCES: Record<string, string> = {
  mensuel: 'Mensuelle',
  mensuelle: 'Mensuelle',
  trimestriel: 'Trimestrielle',
  trimestrielle: 'Trimestrielle',
  semestriel: 'Semestrielle',
  semestrielle: 'Semestrielle',
  annuel: 'Annuelle',
  annuelle: 'Annuelle',
};

const PROFILS_SUPERVISEUR = new Catalogue([
  'Aire de santé',
  'District de santé',
  'Région',
  'Niveau central',
  'Commune',
  'OSCD',
  'Partenaire',
  'Autre',
]);

const TYPES_CONTRAT: Record<string, TypeContrat> = {
  permanent: TypeContrat.PERMANENT,
  temporaire: TypeContrat.TEMPORAIRE,
};

/**
 * Organisation contractuelle : la liste fermée de la DOSTS (08/10/2026), que les
 * réponses libres de l'outil de collecte écrivent de dix façons (« PLAN
 * CAMEROUN », « Plan international », « JH PIEGO »…). Ce qui n'y correspond pas
 * devient « Autres », la réponse d'origine gardée en précision.
 */
const ORGANISATIONS: [RegExp, string][] = [
  [/^plan\b|plann/, 'Plan International Cameroon'],
  [/\bna[fv]i\b/, 'NAFI'],
  [/kasafro/, 'KASAFRO'],
  [/\bgtr\b|\brtg\b/, 'GTR / RTG SIDA'],
  [/\brise\b/, 'RISE (paludisme)'],
  [/shudaser|sudahser/, 'SHUDASER'],
  [/hedecs/, 'HEDECS'],
  [/j\s?h?\s?pie?h?go/, 'Jhpiego'],
  [/reach out/, 'Reach Out Cameroon'],
  [/nolfowop/, 'NOLFOWOP'],
  [/hope for/, 'Hope for a Better Future'],
  [/positive vision/, 'Positive Vision'],
  [/fonds? mondial|global fund/, 'Fonds mondial'],
  [/\buhc\b|couverture sante/, 'UHC (Couverture santé universelle)'],
  [/medicine for humanity/, 'Medicine for Humanity'],
  [/egpaf/, 'EGPAF'],
  [/samar[iy]+a/, 'SAMARIYA'],
];
const CODES_ORGANISATIONS = new Set(
  ORGANISATIONS_CONTRACTUELLES.map((o) => o.valeur),
);

export function organisation(brut: string): {
  organisationContractuelle: string;
  organisationAutrePrecision?: string;
} {
  if (CODES_ORGANISATIONS.has(brut)) return { organisationContractuelle: brut };
  const n = normaliser(brut);
  for (const [motif, code] of ORGANISATIONS)
    if (motif.test(n)) return { organisationContractuelle: code };
  return {
    organisationContractuelle: 'Autres',
    organisationAutrePrecision: brut.slice(0, 200),
  };
}

/**
 * Périodes de formation de l'outil de collecte → année retenue pour la
 * validation du module : la fin de la période. « Avant 2020 » ne donne pas
 * d'année (on ne l'invente pas) ; la validation est enregistrée sans.
 */
const PERIODES = {
  formationAvant2020: null,
  formation2020: 2021,
  formation2022: 2023,
  formation2024: 2025,
  recyclageAvant2020: null,
  recyclage2020: 2021,
  recyclage2022: 2023,
  recyclage2024: 2025,
} as const satisfies Record<string, number | null>;
export type ClePeriode = keyof typeof PERIODES;
export const CLES_PERIODES = Object.keys(PERIODES) as ClePeriode[];

const ACTIVITES_PAR_COLONNE: [
  (
    | 'activitesCuratives'
    | 'activitesPreventives'
    | 'activitesPromotionnelles'
    | 'activitesRehabilitation'
    | 'activitesRapportage'
    | 'activitesReference'
  ),
  TypeActivite,
][] = [
  ['activitesCuratives', TypeActivite.CURATIVE],
  ['activitesPreventives', TypeActivite.PREVENTIVE],
  ['activitesPromotionnelles', TypeActivite.PROMOTIONNELLE],
  ['activitesRehabilitation', TypeActivite.REHABILITATION],
  ['activitesRapportage', TypeActivite.RAPPORTAGE],
  ['activitesReference', TypeActivite.REFERENCE],
];

// ---------------------------------------------------------------------------
// Ligne
// ---------------------------------------------------------------------------

export interface SectionsImportees {
  backgroundProfessionnel?: {
    niveauScolaire?: NiveauScolaire;
    professionPrincipale?: string;
    lieuTravailPrincipal?: string;
    geolocalisationTravail?: { lat: number; lng: number };
    competencesInformatiques?: string[];
    competencesLinguistiques?: string[];
    langueLocalePrincipale?: string;
  };
  anneeEnrolement?: number;
  /** Codes ou libellés des modules suivis, avec l'année retenue ; rapprochés du catalogue par le service. */
  modules?: { code: string; annee: number | null }[];
  /** Codes ou libellés des équipements et intrants reçus ; rapprochés du catalogue par le service. */
  ressources?: string[];
  activites?: { type: TypeActivite; libelle: string }[];
  supervision?: {
    frequence?: string;
    dateDerniereSupervision?: string;
    profilSuperviseur?: string;
    entiteSuperviseuse?: string;
  };
  contrat?: {
    motivationFinanciere?: boolean;
    montantMensuel?: number;
    contractualise?: boolean;
    organisationContractuelle?: string;
    organisationAutrePrecision?: string;
    debutPriseEnCharge?: string;
    finContrat?: string;
    typeContrat?: TypeContrat;
  };
  difficultes?: { type: string; descriptif?: string }[];
  besoinRenforcement?: boolean;
  /** Codes ou libellés des modules demandés en renforcement ; rapprochés par le service. */
  modulesBesoin?: string[];
}

const vide = (o: object) =>
  Object.values(o).every(
    (v) => v === undefined || (Array.isArray(v) && !v.length),
  );

/**
 * « 25 000 », « 25.000 » et « 25000.00 » valent 25 000 : un point ou une virgule ne sépare les milliers que devant
 * exactement trois chiffres, sinon c'est la décimale.
 */
export function lireMontant(brut: string): number {
  return Number(
    brut
      .replace(/\s/g, '')
      .replace(/[.,](?=\d{3}(\D|$))/g, '')
      .replace(',', '.'),
  );
}

/**
 * Lit les sections d'une ligne. Une valeur illisible n'est jamais une cause de
 * rejet : l'agent est repris, la valeur écartée avec un avertissement (un
 * montant mal saisi ne doit pas faire disparaître un agent du registre).
 */
export function analyserSections(
  valeurs: ValeursLigne,
  avertissements: string[],
): SectionsImportees | undefined {
  const s: SectionsImportees = {};
  const ecarter = (libelle: string, cellule: Cellule) =>
    avertissements.push(`${libelle} ignoré(e) : « ${texte(cellule)} »`);

  // -- Parcours ---------------------------------------------------------------
  const bg: NonNullable<SectionsImportees['backgroundProfessionnel']> = {};
  const niveau = texte(valeurs.niveauScolaire);
  if (niveau) {
    const v = NIVEAUX[cleCompacte(niveau)];
    if (v) bg.niveauScolaire = v;
    else ecarter('Niveau scolaire', niveau);
  }
  bg.professionPrincipale = texte(valeurs.professionPrincipale);
  bg.lieuTravailPrincipal = texte(valeurs.lieuTravailPrincipal);
  const gps = point(valeurs.gpsTravail);
  if (gps) bg.geolocalisationTravail = gps;
  else if (gps === null) ecarter('GPS du lieu de travail', valeurs.gpsTravail);
  const informatiques = choix(valeurs.competencesInformatiques, (c) =>
    COMPETENCES_INFORMATIQUES.trouver(c),
  ).map((c) => COMPETENCES_INFORMATIQUES.trouver(c) ?? lisible(c));
  if (informatiques.length) bg.competencesInformatiques = informatiques;
  const linguistiques = choix(valeurs.competencesLinguistiques, (c) =>
    COMPETENCES_LINGUISTIQUES.trouver(c),
  ).map((c) => COMPETENCES_LINGUISTIQUES.trouver(c) ?? lisible(c));
  if (linguistiques.length) bg.competencesLinguistiques = linguistiques;
  bg.langueLocalePrincipale = texte(valeurs.langueLocale);
  if (!vide(bg)) s.backgroundProfessionnel = bg;

  // -- Formation --------------------------------------------------------------
  const enrolement = texte(valeurs.anneeEnrolement);
  if (enrolement) {
    if (/^(19|20)\d{2}$/.test(enrolement)) s.anneeEnrolement = +enrolement;
    else ecarter('Année d’enrôlement', enrolement);
  }
  // Réponses brutes par période : le service les éclate avec le catalogue et
  // garde, pour un module suivi à plusieurs périodes, la plus récente.
  const modules = CLES_PERIODES.flatMap((cle) =>
    choix(valeurs[cle]).map((code) => ({
      code,
      annee: PERIODES[cle],
    })),
  );
  if (modules.length) s.modules = modules;

  // -- Dotations --------------------------------------------------------------
  const ressources = [
    ...choix(valeurs.equipements),
    ...choix(valeurs.intrants),
  ];
  if (ressources.length) s.ressources = ressources;

  // -- Activités --------------------------------------------------------------
  const activites: NonNullable<SectionsImportees['activites']> = [];
  for (const [cle, type] of ACTIVITES_PAR_COLONNE) {
    for (const code of choix(valeurs[cle], (c) => ACTIVITES.trouver(c)))
      activites.push({
        type,
        libelle: ACTIVITES.trouver(code) ?? lisible(code),
      });
  }
  if (activites.length) s.activites = activites;

  // -- Supervision ------------------------------------------------------------
  const sup: NonNullable<SectionsImportees['supervision']> = {};
  const frequences = choix(
    valeurs.frequenceSupervision,
    (c) => FREQUENCES[normaliser(c)],
  );
  if (frequences.length) {
    // Plusieurs fréquences cochées : la première, comme le ferait un choix unique.
    const f = FREQUENCES[normaliser(frequences[0])];
    if (f) sup.frequence = f;
    else ecarter('Fréquence de supervision', frequences[0]);
  }
  const derniere = dateIso(valeurs.dateDerniereSupervision);
  if (derniere) sup.dateDerniereSupervision = derniere;
  else if (derniere === null)
    ecarter('Date de dernière supervision', valeurs.dateDerniereSupervision);
  const profils = choix(valeurs.profilSuperviseur, (c) =>
    PROFILS_SUPERVISEUR.trouver(c),
  ).map((p) => PROFILS_SUPERVISEUR.trouver(p) ?? lisible(p));
  if (profils.length) sup.profilSuperviseur = profils.join(', ');
  sup.entiteSuperviseuse = texte(valeurs.entiteSuperviseuse);
  if (!vide(sup)) s.supervision = sup;

  // -- Contrat ----------------------------------------------------------------
  const ct: NonNullable<SectionsImportees['contrat']> = {};
  const motivation = ouiNon(valeurs.motivationFinanciere);
  if (motivation !== undefined && motivation !== null)
    ct.motivationFinanciere = motivation;
  const montant = texte(valeurs.montantMensuel);
  if (montant) {
    const m = lireMontant(montant);
    if (Number.isFinite(m) && m >= 0 && m < 10_000_000) ct.montantMensuel = m;
    else ecarter('Montant mensuel', montant);
  }
  const contractualise = ouiNon(valeurs.contractualise);
  if (contractualise !== undefined && contractualise !== null)
    ct.contractualise = contractualise;
  const org = texte(valeurs.organisationContractuelle);
  if (org) Object.assign(ct, organisation(org));
  for (const [cle, champ, libelle] of [
    ['debutPriseEnCharge', 'debutPriseEnCharge', 'Début de prise en charge'],
    ['finContrat', 'finContrat', 'Fin du contrat'],
  ] as const) {
    const d = dateIso(valeurs[cle]);
    if (d) ct[champ] = d;
    else if (d === null) ecarter(libelle, valeurs[cle]);
  }
  const type = texte(valeurs.typeContrat);
  if (type) {
    const t = TYPES_CONTRAT[normaliser(type)];
    if (t) ct.typeContrat = t;
    else ecarter('Type de contrat', type);
  }
  if (!vide(ct)) s.contrat = ct;

  // -- Difficultés ------------------------------------------------------------
  const autre = texte(valeurs.autreDifficulte);
  const difficultes = choix(valeurs.difficultes, (c) =>
    DIFFICULTES.trouver(c),
  ).map((code) => {
    const type = DIFFICULTES.trouver(code) ?? lisible(code);
    return type === 'Autres (à préciser)' && autre
      ? { type, descriptif: autre }
      : { type };
  });
  if (difficultes.length) s.difficultes = difficultes;

  // -- Besoins de renforcement ------------------------------------------------
  const besoin = ouiNon(valeurs.besoinRenforcement);
  if (besoin !== undefined && besoin !== null) s.besoinRenforcement = besoin;
  const modulesBesoin = choix(valeurs.modulesBesoin);
  if (modulesBesoin.length) s.modulesBesoin = modulesBesoin;

  return vide(s) ? undefined : s;
}
