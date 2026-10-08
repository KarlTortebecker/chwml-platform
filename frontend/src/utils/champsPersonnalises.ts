/**
 * Champs ajoutés au formulaire de la fiche par l'administrateur (miroir de
 * backend/src/formulaire/champs-personnalises.ts pour l'affichage). Le serveur
 * reste seul juge de la validité des valeurs.
 */

export type TypeChamp =
  | 'TEXTE'
  | 'TEXTE_LONG'
  | 'NOMBRE'
  | 'DATE'
  | 'LISTE'
  | 'LISTE_MULTIPLE'
  | 'OUI_NON';

export type SectionFormulaire =
  | 'IDENTIFICATION'
  | 'LOCALISATION'
  | 'PROFESSIONNEL'
  | 'FORMATION'
  | 'SUIVI';

/** Dans l'ordre des cinq écrans du formulaire de fiche. */
export const SECTIONS_FORMULAIRE: SectionFormulaire[] = [
  'IDENTIFICATION',
  'LOCALISATION',
  'PROFESSIONNEL',
  'FORMATION',
  'SUIVI',
];

export const TYPES_CHAMP: TypeChamp[] = [
  'TEXTE',
  'TEXTE_LONG',
  'NOMBRE',
  'DATE',
  'LISTE',
  'LISTE_MULTIPLE',
  'OUI_NON',
];

export interface OptionChamp {
  valeur: string;
  libelle: string;
  libelleEn?: string | null;
  /** Choisir cette valeur (« Autres ») exige un texte de précision. */
  precision?: boolean;
}

export interface ConditionChamp {
  cle: string;
  valeurs: string[];
}

export interface ChampFormulaire {
  id: string;
  cle: string;
  libelle: string;
  libelleEn: string | null;
  aide: string | null;
  section: SectionFormulaire;
  type: TypeChamp;
  obligatoire: boolean;
  valeurUnique: boolean;
  reporting: boolean;
  options: OptionChamp[];
  condition: ConditionChamp | null;
  ordre: number;
  actif: boolean;
}

/** Nom du champ dans le formulaire Ant Design : préfixe pour ne jamais heurter un champ de base. */
export const nomChamp = (cle: string) => `cp_${cle}`;

export const estListe = (type: TypeChamp) => type === 'LISTE' || type === 'LISTE_MULTIPLE';

const enAnglais = (langue: string) => langue.toLowerCase().startsWith('en');

export function libelleChamp(champ: Pick<ChampFormulaire, 'libelle' | 'libelleEn'>, langue: string): string {
  return enAnglais(langue) && champ.libelleEn ? champ.libelleEn : champ.libelle;
}

export function libelleOption(option: OptionChamp, langue: string): string {
  return enAnglais(langue) && option.libelleEn ? option.libelleEn : option.libelle;
}

export function estVide(valeur: unknown): boolean {
  if (valeur === null || valeur === undefined) return true;
  if (typeof valeur === 'string') return valeur.trim() === '';
  if (Array.isArray(valeur)) return valeur.length === 0;
  return false;
}

const enChaine = (valeur: unknown): string =>
  typeof valeur === 'string' ? valeur : typeof valeur === 'number' || typeof valeur === 'boolean' ? String(valeur) : '';

/** Le champ s'affiche-t-il, vu les valeurs saisies (clé du champ → valeur) ? */
export function conditionRemplie(condition: ConditionChamp | null, valeurs: Record<string, unknown>): boolean {
  if (!condition) return true;
  const v = valeurs[condition.cle];
  const presentes = Array.isArray(v) ? v.map(enChaine) : v === null || v === undefined ? [] : [enChaine(v)];
  return presentes.some((p) => condition.valeurs.includes(p));
}

/** Valeur lisible d'un champ pour la fiche détaillée. */
export function valeurAffichee(
  champ: Pick<ChampFormulaire, 'type' | 'options'>,
  valeur: unknown,
  langue: string,
  oui: string,
  non: string,
): string {
  if (estVide(valeur)) return '';
  const option = (v: unknown) => {
    const o = champ.options.find((x) => x.valeur === enChaine(v));
    return o ? libelleOption(o, langue) : enChaine(v);
  };
  switch (champ.type) {
    case 'OUI_NON':
      return valeur === true ? oui : valeur === false ? non : '';
    case 'LISTE':
      return option(valeur);
    case 'LISTE_MULTIPLE':
      return Array.isArray(valeur) ? valeur.map(option).join(', ') : option(valeur);
    case 'DATE': {
      const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(enChaine(valeur));
      return m ? `${m[3]}/${m[2]}/${m[1]}` : enChaine(valeur);
    }
    default:
      return enChaine(valeur);
  }
}

/** Identifiant stable proposé à partir d'un libellé (« Date de la formation » → date_de_la_formation). */
export function cleDepuisLibelle(libelle: string): string {
  const base = libelle
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  return /^[a-z]/.test(base) ? base : base ? `champ_${base}`.slice(0, 40) : '';
}

/** Champ de base « organisation signataire » et le texte de précision d'un « Autres ». */
export const CLE_ORGANISATION = 'contrat_organisationContractuelle';
export const NOM_PRECISION_ORGANISATION = 'contrat_organisationAutrePrecision';

/** Réglage d'un champ de base par l'administrateur ; `null` = comportement du code. */
export interface ConfigBase {
  cle: string;
  libelle: string | null;
  libelleEn: string | null;
  aide: string | null;
  obligatoire: boolean | null;
  masque: boolean;
  options: OptionChamp[] | null;
}

export type NatureChampBase = 'texte' | 'date' | 'nombre' | 'enum' | 'liste_fixe' | 'booleen' | 'tableau';

export interface ChampBaseAdmin {
  cle: string;
  section: SectionFormulaire;
  chemin: string;
  nature: NatureChampBase;
  verrouille: boolean;
  listePossible: boolean;
  /** Valeurs sur lesquelles ce champ peut commander l'affichage d'un autre ; `null` s'il ne s'y prête pas. */
  valeursCondition: string[] | null;
  config: ConfigBase | null;
}

/** Clé de traduction (espace `ascp`) du libellé d'origine de chaque champ de base. */
export const LIBELLE_CHAMP_BASE: Record<string, string> = {
  nomComplet: 'form.identification.fields.nomComplet.label',
  prenom: 'form.identification.fields.prenom.label',
  petitNomLocal: 'form.identification.fields.petitNomLocal.label',
  sexe: 'form.identification.fields.sexe.label',
  dateNaissance: 'form.identification.fields.dateNaissance.label',
  villeNaissance: 'form.identification.fields.villeNaissance.label',
  regionNaissance: 'form.identification.fields.regionNaissance.label',
  nomMere: 'form.identification.fields.nomMere.label',
  regionOrigineDuPere: 'form.identification.fields.regionOrigineDuPere.label',
  statutMatrimonial: 'form.identification.fields.statutMatrimonial.label',
  nombreEnfants: 'form.identification.fields.nombreEnfants.label',
  conditionPhysique: 'form.identification.fields.conditionPhysique.label',
  telephone: 'form.identification.fields.telephone.label',
  telephoneSecondaire: 'form.identification.fields.telephoneSecondaire.label',
  email: 'form.identification.fields.email.label',
  numeroCNI: 'form.identification.fields.numeroCNI.label',
  dateDelivranceCNI: 'form.identification.fields.dateDelivranceCNI.label',
  numeroMinfi: 'form.identification.fields.numeroMinfi.label',
  adresse_quartierDomicile: 'form.localisation.quartier.label',
  bg_niveauScolaire: 'form.background.fields.niveauScolaire.label',
  bg_professionPrincipale: 'form.background.fields.professionPrincipale.label',
  bg_lieuTravailPrincipal: 'form.background.fields.lieuTravailPrincipal.label',
  bg_langueLocalePrincipale: 'form.background.fields.langueLocalePrincipale.label',
  bg_autresLanguesLocales: 'form.background.fields.autresLanguesLocales.label',
  bg_competencesInformatiques: 'form.background.competencesInformatiquesLabel',
  bg_competencesLinguistiques: 'form.background.competencesLinguistiquesLabel',
  statutFonctionnel: 'form.suivi.statut.label',
  dateEffetStatut: 'form.suivi.dateEffet.label',
  sup_frequence: 'form.suivi.supervision.frequence.label',
  sup_dateDerniereSupervision: 'form.suivi.supervision.dateDerniere.label',
  sup_entiteSuperviseuse: 'form.suivi.supervision.entite.label',
  sup_profilSuperviseur: 'form.suivi.supervision.profil.label',
  contrat_motivationFinanciere: 'form.suivi.contrat.motivationFinanciere.label',
  contrat_montantMensuel: 'form.suivi.contrat.montantMensuel.label',
  contrat_contractualise: 'form.suivi.contrat.contractualise.label',
  contrat_organisationContractuelle: 'form.suivi.contrat.organisation.label',
  contrat_typeContrat: 'form.suivi.contrat.type.label',
  contrat_debutPriseEnCharge: 'form.suivi.contrat.debut.label',
  contrat_finContrat: 'form.suivi.contrat.fin.label',
};

/** Préfixe de traduction (espace `ascp`) des valeurs d'un champ de base à choix fixe. */
export const TRADUCTION_VALEURS_BASE: Record<string, string> = {
  sexe: 'options.sexe',
  statutMatrimonial: 'options.statutMatrimonial',
  conditionPhysique: 'options.conditionPhysique',
  bg_niveauScolaire: 'options.niveauScolaire',
  statutFonctionnel: 'options.statutAsc',
  contrat_typeContrat: 'options.typeContrat',
};

/**
 * Valeur d'un champ de base dans la fiche détaillée renvoyée par l'API, d'après
 * le nom du champ dans le formulaire de saisie : `adresse_x`, `bg_x`, `sup_x`
 * et `contrat_x` se lisent dans leur bloc (les deux derniers, dans la ligne la
 * plus récente), les autres à la racine.
 */
export function valeurBaseDeFiche(fiche: Record<string, unknown> | null | undefined, cle: string): unknown {
  if (!fiche) return undefined;
  const bloc = (nom: string) => fiche[nom] as Record<string, unknown> | undefined;
  const premiere = (nom: string) => (fiche[nom] as Record<string, unknown>[] | undefined)?.[0];
  if (cle.startsWith('adresse_')) return bloc('adresse')?.[cle.slice(8)];
  if (cle.startsWith('bg_')) return bloc('backgroundProfessionnel')?.[cle.slice(3)];
  if (cle.startsWith('sup_')) return premiere('supervisions')?.[cle.slice(4)];
  if (cle.startsWith('contrat_')) return premiere('contrats')?.[cle.slice(8)];
  return fiche[cle];
}
