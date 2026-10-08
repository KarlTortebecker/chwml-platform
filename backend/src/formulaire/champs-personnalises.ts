/**
 * Champs personnalisés du formulaire de la fiche ASC : définitions et règles de
 * validation des valeurs. Module pur, sans accès base.
 *
 * Décisions de la DOSTS (réunion du 07/10/2026) : seul l'administrateur modifie
 * le formulaire, sans développeur ; un champ retiré n'est jamais supprimé (ses
 * données restent) ; chaque version est conservée ; une modification s'applique
 * aussitôt ; chaque champ dit s'il est « destiné au reporting » ; certains
 * champs ne s'affichent que selon la réponse à un autre.
 */

export enum TypeChamp {
  TEXTE = 'TEXTE',
  TEXTE_LONG = 'TEXTE_LONG',
  NOMBRE = 'NOMBRE',
  DATE = 'DATE',
  LISTE = 'LISTE',
  LISTE_MULTIPLE = 'LISTE_MULTIPLE',
  OUI_NON = 'OUI_NON',
}

/** Les cinq écrans du formulaire de fiche. */
export enum SectionFormulaire {
  IDENTIFICATION = 'IDENTIFICATION',
  LOCALISATION = 'LOCALISATION',
  PROFESSIONNEL = 'PROFESSIONNEL',
  FORMATION = 'FORMATION',
  SUIVI = 'SUIVI',
}

export interface OptionChamp {
  /** Valeur stockée, stable : ne change pas quand on corrige le libellé. */
  valeur: string;
  libelle: string;
  libelleEn?: string;
  /** Choisir cette valeur (« Autres ») exige un texte de précision. */
  precision?: boolean;
}

/** Le champ ne s'affiche que si le champ `cle` vaut l'une des `valeurs`. */
export interface ConditionChamp {
  cle: string;
  valeurs: string[];
}

export interface DefinitionChamp {
  cle: string;
  type: TypeChamp;
  obligatoire: boolean;
  valeurUnique: boolean;
  actif: boolean;
  options: OptionChamp[];
  condition: ConditionChamp | null;
}

export type ValeursChamps = Record<string, unknown>;

export interface ErreurChamp {
  cle: string;
  message: string;
}

export const TEXTE_MAX = 300;
export const TEXTE_LONG_MAX = 5000;
export const CLE_VALIDE = /^[a-z][a-z0-9_]{1,39}$/;

/** `true` quand la valeur ne dit rien (champ vide). */
export function estVide(valeur: unknown): boolean {
  if (valeur === null || valeur === undefined) return true;
  if (typeof valeur === 'string') return valeur.trim() === '';
  if (Array.isArray(valeur)) return valeur.length === 0;
  return false;
}

/** Représentation texte d'une valeur simple ; les objets n'en ont pas (chaîne vide). */
function enChaine(valeur: unknown): string {
  if (typeof valeur === 'string') return valeur;
  if (typeof valeur === 'number' || typeof valeur === 'boolean')
    return String(valeur);
  return '';
}

function enTexte(valeur: unknown): string[] {
  if (Array.isArray(valeur)) return valeur.map(enChaine);
  if (valeur === null || valeur === undefined) return [];
  return [enChaine(valeur)];
}

/** La condition d'affichage d'un champ est-elle remplie, vu l'état final de la fiche ? */
export function conditionRemplie(
  condition: ConditionChamp | null,
  valeurs: ValeursChamps,
): boolean {
  if (!condition) return true;
  const presentes = enTexte(valeurs[condition.cle]);
  return presentes.some((v) => condition.valeurs.includes(v));
}

function jourValide(texte: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texte);
  if (!m) return false;
  const [a, mo, j] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (a < 1900 || a > 2100) return false;
  const d = new Date(Date.UTC(a, mo - 1, j));
  return (
    d.getUTCFullYear() === a &&
    d.getUTCMonth() === mo - 1 &&
    d.getUTCDate() === j
  );
}

/**
 * Normalise une valeur saisie selon le type du champ. Renvoie `{ valeur }`
 * (jamais `undefined` : un champ vide devient `null`) ou `{ erreur }`.
 */
export function normaliserValeur(
  def: DefinitionChamp,
  brute: unknown,
): { valeur: unknown } | { erreur: string } {
  if (estVide(brute)) return { valeur: null };
  switch (def.type) {
    case TypeChamp.TEXTE:
    case TypeChamp.TEXTE_LONG: {
      if (typeof brute !== 'string') return { erreur: 'Texte attendu' };
      const t = brute.replace(/\s+/g, ' ').trim();
      const max = def.type === TypeChamp.TEXTE ? TEXTE_MAX : TEXTE_LONG_MAX;
      if (t.length > max) return { erreur: `${max} caractères au plus` };
      return { valeur: def.type === TypeChamp.TEXTE_LONG ? brute.trim() : t };
    }
    case TypeChamp.NOMBRE: {
      const n =
        typeof brute === 'number'
          ? brute
          : Number(String(brute).replace(',', '.'));
      if (!Number.isFinite(n)) return { erreur: 'Nombre attendu' };
      return { valeur: n };
    }
    case TypeChamp.DATE: {
      if (typeof brute !== 'string')
        return { erreur: 'Date attendue (AAAA-MM-JJ)' };
      const jour = brute.slice(0, 10);
      if (!jourValide(jour))
        return { erreur: 'Date illisible (AAAA-MM-JJ attendu)' };
      return { valeur: jour };
    }
    case TypeChamp.OUI_NON: {
      if (typeof brute === 'boolean') return { valeur: brute };
      if (brute === 'true' || brute === 'false')
        return { valeur: brute === 'true' };
      return { erreur: 'Oui ou non attendu' };
    }
    case TypeChamp.LISTE: {
      if (Array.isArray(brute) || typeof brute === 'object')
        return { erreur: 'Une seule valeur attendue' };
      const v = enChaine(brute);
      if (!def.options.some((o) => o.valeur === v))
        return { erreur: 'Valeur absente de la liste' };
      return { valeur: v };
    }
    case TypeChamp.LISTE_MULTIPLE: {
      if (!Array.isArray(brute)) return { erreur: 'Liste de valeurs attendue' };
      const valeurs = [...new Set(brute.map(enChaine))];
      const inconnue = valeurs.find(
        (v) => !def.options.some((o) => o.valeur === v),
      );
      if (inconnue !== undefined)
        return { erreur: `Valeur absente de la liste : « ${inconnue} »` };
      return { valeur: valeurs };
    }
  }
}

export interface ResultatValidation {
  /** Valeurs à enregistrer : `null` efface un champ. Contient seulement les clés envoyées. */
  valeurs: ValeursChamps;
  erreurs: ErreurChamp[];
}

/**
 * Valide les valeurs envoyées pour une fiche.
 *
 * - `existantes` : valeurs déjà enregistrées (vide à la création) ; sert à juger
 *   des conditions d'affichage et du caractère obligatoire sur l'état final.
 * - À la création, tout champ obligatoire et affiché doit être renseigné. À la
 *   modification, seuls les champs envoyés sont contrôlés : une fiche ancienne,
 *   antérieure à un nouveau champ obligatoire, reste modifiable.
 * - Un champ dont la condition n'est plus remplie est effacé : sa valeur
 *   n'aurait plus de sens.
 */
export function validerChampsPersonnalises(
  definitions: DefinitionChamp[],
  envoyees: ValeursChamps,
  existantes: ValeursChamps,
  creation: boolean,
  contexteBase: ValeursChamps = {},
): ResultatValidation {
  const erreurs: ErreurChamp[] = [];
  const valeurs: ValeursChamps = {};
  const parCle = new Map(definitions.map((d) => [d.cle, d]));

  for (const [cle, brute] of Object.entries(envoyees)) {
    const def = parCle.get(cle);
    if (!def || !def.actif) {
      erreurs.push({ cle, message: 'Champ inconnu ou désactivé' });
      continue;
    }
    const r = normaliserValeur(def, brute);
    if ('erreur' in r) erreurs.push({ cle, message: r.erreur });
    else valeurs[cle] = r.valeur;
  }

  // État final de la fiche, pour les conditions et les champs obligatoires.
  // Les champs de base dont dépend un champ personnalisé (« type de contrat ») complètent l'état.
  const final: ValeursChamps = { ...contexteBase, ...existantes };
  for (const [cle, v] of Object.entries(valeurs)) {
    if (v === null) delete final[cle];
    else final[cle] = v;
  }

  for (const def of definitions) {
    if (!def.actif) continue;
    const affiche = conditionRemplie(def.condition, final);
    if (!affiche) {
      // Champ masqué : on efface sa valeur, qu'elle vienne d'avant ou d'ici.
      if (!estVide(final[def.cle])) valeurs[def.cle] = null;
      continue;
    }
    const concerne = creation || def.cle in envoyees;
    if (def.obligatoire && concerne && estVide(final[def.cle]))
      erreurs.push({ cle: def.cle, message: 'Champ obligatoire' });
  }

  return { valeurs, erreurs };
}

/** Fusionne les valeurs validées dans celles qui existent (`null` retire la clé). */
export function fusionnerValeurs(
  existantes: ValeursChamps,
  validees: ValeursChamps,
): ValeursChamps {
  const resultat: ValeursChamps = { ...existantes };
  for (const [cle, v] of Object.entries(validees)) {
    if (v === null) delete resultat[cle];
    else resultat[cle] = v;
  }
  return resultat;
}

/** Erreurs de cohérence d'une définition de champ (avant enregistrement). */
export function verifierDefinition(
  def: Pick<DefinitionChamp, 'cle' | 'type' | 'options' | 'condition'>,
  autres: Pick<DefinitionChamp, 'cle' | 'type' | 'options' | 'condition'>[],
  clesReservees: ReadonlySet<string>,
  /** Valeurs permises d'un champ de base, ou `null` s'il n'en est pas un ou ne peut commander un affichage. */
  cibleBase: (cle: string) => string[] | null = () => null,
): string[] {
  const problemes: string[] = [];
  if (!CLE_VALIDE.test(def.cle))
    problemes.push(
      'Identifiant invalide : lettres minuscules, chiffres et _, commençant par une lettre (2 à 40 caractères)',
    );
  if (clesReservees.has(def.cle))
    problemes.push(
      'Cet identifiant est réservé à un champ du formulaire de base',
    );
  const liste =
    def.type === TypeChamp.LISTE || def.type === TypeChamp.LISTE_MULTIPLE;
  if (liste && def.options.length < 1)
    problemes.push('Une liste exige au moins une valeur');
  if (!liste && def.options.length)
    problemes.push('Seules les listes portent des valeurs');
  const vues = new Set<string>();
  for (const o of def.options) {
    if (!o.valeur.trim() || !o.libelle.trim())
      problemes.push('Chaque valeur de liste exige un code et un libellé');
    if (vues.has(o.valeur))
      problemes.push(`Valeur de liste en double : « ${o.valeur} »`);
    vues.add(o.valeur);
  }
  if (def.condition) {
    if (def.condition.cle === def.cle)
      problemes.push('Un champ ne peut pas dépendre de lui-même');
    const cible = autres.find((a) => a.cle === def.condition!.cle);
    const valeursBase = cible ? null : cibleBase(def.condition.cle);
    if (valeursBase) {
      const inconnue = def.condition.valeurs.find(
        (v) => !valeursBase.includes(v),
      );
      if (inconnue !== undefined)
        problemes.push(
          `La valeur « ${inconnue} » n'existe pas dans le champ « ${def.condition.cle} »`,
        );
    } else if (!cible)
      problemes.push(
        `Le champ « ${def.condition.cle} », dont dépend celui-ci, n'existe pas ou ne peut pas commander l'affichage d'un autre champ`,
      );
    else if (
      cible.type === TypeChamp.LISTE ||
      cible.type === TypeChamp.LISTE_MULTIPLE
    ) {
      const inconnue = def.condition.valeurs.find(
        (v) => !cible.options.some((o) => o.valeur === v),
      );
      if (inconnue !== undefined)
        problemes.push(
          `La valeur « ${inconnue} » n'existe pas dans le champ « ${cible.cle} »`,
        );
    } else if (cible.type === TypeChamp.OUI_NON) {
      if (def.condition.valeurs.some((v) => v !== 'true' && v !== 'false'))
        problemes.push(
          'Un champ oui/non se conditionne par « true » ou « false »',
        );
    }
    if (!def.condition.valeurs.length)
      problemes.push('La condition exige au moins une valeur');
    // Cycle : A dépend de B qui dépend de A (directement ou par un détour) : aucun ne s'afficherait jamais.
    const parCle = new Map(autres.map((a) => [a.cle, a]));
    let courant = parCle.get(def.condition.cle);
    const vus = new Set<string>([def.cle]);
    while (courant?.condition) {
      if (vus.has(courant.cle)) break;
      vus.add(courant.cle);
      if (courant.condition.cle === def.cle) {
        problemes.push('Dépendance circulaire entre champs');
        break;
      }
      courant = parCle.get(courant.condition.cle);
    }
  }
  return problemes;
}
