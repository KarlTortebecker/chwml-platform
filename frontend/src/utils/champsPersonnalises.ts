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
