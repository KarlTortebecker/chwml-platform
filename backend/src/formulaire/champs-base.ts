import { NiveauScolaire } from '../ascp/entities/background-professionnel.embeddable';
import {
  ConditionPhysique,
  Sexe,
  StatutASC,
  StatutMatrimonial,
} from '../ascp/entities/ascp.entity';
import { TypeContrat } from '../ascp/entities/contrat.entity';
import {
  ErreurChamp,
  OptionChamp,
  SectionFormulaire,
  estVide,
} from './champs-personnalises';

/**
 * Champs de base du formulaire de la fiche (ceux qui existent dans le code) et
 * ce que l'administrateur peut en changer sans développeur : libellé, aide,
 * caractère obligatoire, masquage, et — pour un champ texte libre — le
 * remplacement par une liste de valeurs. Module pur, sans accès base.
 *
 * Protégés (réunion du 08/10/2026) : identifiant national, nom et prénom,
 * catégorie et statut, localisation géographique, champs de validation. Ils ne
 * figurent ici que s'ils sont dans le formulaire de saisie, et verrouillés.
 *
 * `cle` est le nom du champ dans le formulaire de saisie ; `chemin` son
 * emplacement dans le corps envoyé à l'API.
 */

export type NatureChampBase =
  | 'texte' // texte libre : peut devenir une liste de valeurs
  | 'date'
  | 'nombre'
  | 'enum' // valeurs fixées par la base de données (sexe, statut…)
  | 'liste_fixe' // liste prévue par le formulaire (régions, fréquences)
  | 'booleen'
  | 'tableau';

export interface ChampBase {
  cle: string;
  section: SectionFormulaire;
  chemin: string;
  nature: NatureChampBase;
  verrouille: boolean;
  /** Valeurs d'un choix fixe (énumération de la base) ; sert aux conditions d'affichage. */
  valeurs?: string[];
}

const S = SectionFormulaire;
const champ = (
  cle: string,
  section: SectionFormulaire,
  chemin: string,
  nature: NatureChampBase,
  verrouille = false,
  valeurs?: string[],
): ChampBase => ({
  cle,
  section,
  chemin,
  nature,
  verrouille,
  ...(valeurs ? { valeurs } : {}),
});

export const CHAMPS_BASE: ChampBase[] = [
  champ('nomComplet', S.IDENTIFICATION, 'nomComplet', 'texte', true),
  champ('prenom', S.IDENTIFICATION, 'prenom', 'texte', true),
  champ('petitNomLocal', S.IDENTIFICATION, 'petitNomLocal', 'texte'),
  champ('sexe', S.IDENTIFICATION, 'sexe', 'enum', false, Object.values(Sexe)),
  champ('dateNaissance', S.IDENTIFICATION, 'dateNaissance', 'date'),
  champ('villeNaissance', S.IDENTIFICATION, 'villeNaissance', 'texte'),
  champ('regionNaissance', S.IDENTIFICATION, 'regionNaissance', 'liste_fixe'),
  champ('nomMere', S.IDENTIFICATION, 'nomMere', 'texte'),
  champ(
    'regionOrigineDuPere',
    S.IDENTIFICATION,
    'regionOrigineDuPere',
    'liste_fixe',
  ),
  champ(
    'statutMatrimonial',
    S.IDENTIFICATION,
    'statutMatrimonial',
    'enum',
    false,
    Object.values(StatutMatrimonial),
  ),
  champ('nombreEnfants', S.IDENTIFICATION, 'nombreEnfants', 'nombre'),
  champ(
    'conditionPhysique',
    S.IDENTIFICATION,
    'conditionPhysique',
    'enum',
    false,
    Object.values(ConditionPhysique),
  ),
  champ('telephone', S.IDENTIFICATION, 'telephone', 'texte'),
  champ(
    'telephoneSecondaire',
    S.IDENTIFICATION,
    'telephoneSecondaire',
    'texte',
  ),
  champ('email', S.IDENTIFICATION, 'email', 'texte'),
  champ('numeroCNI', S.IDENTIFICATION, 'numeroCNI', 'texte'),
  champ('dateDelivranceCNI', S.IDENTIFICATION, 'dateDelivranceCNI', 'date'),
  champ('numeroMinfi', S.IDENTIFICATION, 'numeroMinfi', 'texte'),
  champ(
    'adresse_quartierDomicile',
    S.LOCALISATION,
    'adresse.quartierDomicile',
    'texte',
  ),
  champ(
    'bg_niveauScolaire',
    S.PROFESSIONNEL,
    'backgroundProfessionnel.niveauScolaire',
    'enum',
    false,
    Object.values(NiveauScolaire),
  ),
  champ(
    'bg_professionPrincipale',
    S.PROFESSIONNEL,
    'backgroundProfessionnel.professionPrincipale',
    'texte',
  ),
  champ(
    'bg_lieuTravailPrincipal',
    S.PROFESSIONNEL,
    'backgroundProfessionnel.lieuTravailPrincipal',
    'texte',
  ),
  champ(
    'bg_langueLocalePrincipale',
    S.PROFESSIONNEL,
    'backgroundProfessionnel.langueLocalePrincipale',
    'texte',
  ),
  champ(
    'bg_autresLanguesLocales',
    S.PROFESSIONNEL,
    'backgroundProfessionnel.autresLanguesLocales',
    'texte',
  ),
  champ(
    'bg_competencesInformatiques',
    S.PROFESSIONNEL,
    'backgroundProfessionnel.competencesInformatiques',
    'tableau',
  ),
  champ(
    'bg_competencesLinguistiques',
    S.PROFESSIONNEL,
    'backgroundProfessionnel.competencesLinguistiques',
    'tableau',
  ),
  champ(
    'statutFonctionnel',
    S.SUIVI,
    'statutFonctionnel',
    'enum',
    true,
    Object.values(StatutASC),
  ),
  champ('dateEffetStatut', S.SUIVI, 'dateEffetStatut', 'date'),
  champ('sup_frequence', S.SUIVI, 'supervision.frequence', 'liste_fixe'),
  champ(
    'sup_dateDerniereSupervision',
    S.SUIVI,
    'supervision.dateDerniereSupervision',
    'date',
  ),
  champ(
    'sup_entiteSuperviseuse',
    S.SUIVI,
    'supervision.entiteSuperviseuse',
    'texte',
  ),
  champ(
    'sup_profilSuperviseur',
    S.SUIVI,
    'supervision.profilSuperviseur',
    'texte',
  ),
  champ(
    'contrat_motivationFinanciere',
    S.SUIVI,
    'contrat.motivationFinanciere',
    'booleen',
  ),
  champ('contrat_montantMensuel', S.SUIVI, 'contrat.montantMensuel', 'nombre'),
  champ('contrat_contractualise', S.SUIVI, 'contrat.contractualise', 'booleen'),
  champ(
    'contrat_organisationContractuelle',
    S.SUIVI,
    'contrat.organisationContractuelle',
    'texte',
  ),
  champ(
    'contrat_typeContrat',
    S.SUIVI,
    'contrat.typeContrat',
    'enum',
    false,
    Object.values(TypeContrat),
  ),
  champ(
    'contrat_debutPriseEnCharge',
    S.SUIVI,
    'contrat.debutPriseEnCharge',
    'date',
  ),
  champ('contrat_finContrat', S.SUIVI, 'contrat.finContrat', 'date'),
];

export const CHAMP_BASE_PAR_CLE = new Map(CHAMPS_BASE.map((c) => [c.cle, c]));

/** Chemin du texte de précision qui accompagne une valeur « Autre, à préciser ». */
export const CHEMIN_PRECISION_ORGANISATION =
  'contrat.organisationAutrePrecision';
/** Nom du champ de précision dans le formulaire de saisie (pour rattacher l'erreur au bon champ). */
export const NOM_PRECISION_ORGANISATION = 'contrat_organisationAutrePrecision';

/** Un champ texte libre non protégé peut être remplacé par une liste de valeurs. */
export const listePossible = (c: ChampBase): boolean =>
  c.nature === 'texte' && !c.verrouille;

/** Réglages d'un champ de base ; `null` = comportement du code. */
export interface ConfigBase {
  cle: string;
  libelle: string | null;
  libelleEn: string | null;
  aide: string | null;
  obligatoire: boolean | null;
  masque: boolean;
  options: OptionChamp[] | null;
}

/** Valeur à `chemin` (« contrat.typeContrat ») dans un objet imbriqué. */
export function valeurAuChemin(source: unknown, chemin: string): unknown {
  let courant: unknown = source;
  for (const part of chemin.split('.')) {
    if (courant === null || typeof courant !== 'object') return undefined;
    courant = (courant as Record<string, unknown>)[part];
  }
  return courant;
}

/** Problèmes d'un réglage avant enregistrement. */
export function verifierConfigBase(
  def: ChampBase,
  cfg: Pick<ConfigBase, 'obligatoire' | 'masque' | 'options'>,
): string[] {
  const problemes: string[] = [];
  if (def.verrouille)
    problemes.push('Ce champ de base est protégé : il ne se modifie pas ici');
  if (cfg.options && cfg.options.length && !listePossible(def))
    problemes.push(
      'Seul un champ texte libre peut être remplacé par une liste de valeurs',
    );
  if (cfg.masque && cfg.obligatoire === true)
    problemes.push('Un champ masqué ne peut pas être obligatoire');
  if (def.nature === 'booleen' && cfg.obligatoire === true)
    problemes.push('Une case à cocher ne peut pas être obligatoire');
  const vues = new Set<string>();
  for (const o of cfg.options ?? []) {
    if (!o.valeur.trim() || !o.libelle.trim())
      problemes.push('Chaque valeur de liste exige un code et un libellé');
    if (vues.has(o.valeur))
      problemes.push(`Valeur de liste en double : « ${o.valeur} »`);
    vues.add(o.valeur);
  }
  return problemes;
}

/**
 * Contrôle d'une fiche contre les réglages des champs de base.
 *
 * - **Obligatoire** : exigé à la création seulement (une fiche existante reste
 *   modifiable) ; un champ masqué n'est jamais exigé.
 * - **Liste de valeurs** : la valeur envoyée doit en faire partie, sauf si elle
 *   est inchangée (une ancienne saisie libre ne doit pas rendre la fiche
 *   inmodifiable).
 * - **Précision** : une valeur dont l'option demande une précision (« Autres, à
 *   préciser ») exige le texte de précision.
 *
 * `actuelles` : valeurs enregistrées de la fiche, par chemin (vide à la création).
 */
export function controlerChampsBase(
  configs: ConfigBase[],
  corps: unknown,
  creation: boolean,
  actuelles: Record<string, unknown>,
): ErreurChamp[] {
  const erreurs: ErreurChamp[] = [];
  for (const cfg of configs) {
    const def = CHAMP_BASE_PAR_CLE.get(cfg.cle);
    if (!def || def.verrouille) continue;
    const envoyee = valeurAuChemin(corps, def.chemin);

    if (creation && cfg.obligatoire === true && !cfg.masque) {
      const vide =
        def.nature === 'booleen'
          ? envoyee === undefined || envoyee === null
          : estVide(envoyee);
      if (vide) {
        erreurs.push({ cle: cfg.cle, message: 'Champ obligatoire' });
        continue;
      }
    }

    if (cfg.options?.length && !estVide(envoyee)) {
      const valeur = typeof envoyee === 'string' ? envoyee : '';
      const option = cfg.options.find((o) => o.valeur === valeur);
      if (!option && valeur !== actuelles[def.chemin])
        erreurs.push({ cle: cfg.cle, message: 'Valeur absente de la liste' });
      if (option?.precision) {
        const precision = valeurAuChemin(corps, CHEMIN_PRECISION_ORGANISATION);
        if (estVide(precision))
          erreurs.push({
            cle: NOM_PRECISION_ORGANISATION,
            message: 'Précision obligatoire',
          });
      }
    }
  }
  return erreurs;
}

/**
 * Valeurs sur lesquelles un champ de base peut commander l'affichage d'un autre
 * champ (« s'affiche si le type de contrat est temporaire ») ; `null` si le champ
 * ne s'y prête pas (date, nombre, texte libre sans liste, choix multiples).
 * Un champ protégé peut être lu (« si le statut est décédé »), pas modifié.
 */
export function valeursConditionnables(
  def: ChampBase,
  config?: Pick<ConfigBase, 'options'> | null,
): string[] | null {
  if (def.valeurs) return def.valeurs;
  if (def.nature === 'booleen') return ['true', 'false'];
  if (def.nature === 'texte' && config?.options?.length)
    return config.options.map((o) => o.valeur);
  return null;
}
