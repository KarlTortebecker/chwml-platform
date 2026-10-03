/**
 * Chaîne de validation d'une fiche (manuel de gouvernance, POS-01) : aire de
 * santé → district → région → DOSTS. Miroir de `backend/src/ascp/validation-workflow.ts`,
 * qui reste l'autorité : le serveur refuse toute action non permise. Ces règles
 * ne servent qu'à n'afficher que les boutons utiles.
 */
export type StatutValidation =
  | 'BROUILLON'
  | 'SOUMISE'
  | 'ENREGISTREE'
  | 'CONFIRMEE'
  | 'VALIDEE'
  | 'A_CORRIGER';

export type ActionValidation = 'soumettre' | 'enregistrer' | 'confirmer' | 'valider' | 'rejeter';

/** Étapes dans l'ordre : l'indice d'un statut dit combien d'étapes sont franchies. */
export const ORDRE_VALIDATION: StatutValidation[] = [
  'BROUILLON',
  'SOUMISE',
  'ENREGISTREE',
  'CONFIRMEE',
  'VALIDEE',
];

export const COULEUR_STATUT: Record<StatutValidation, string> = {
  BROUILLON: 'default',
  SOUMISE: 'gold',
  ENREGISTREE: 'blue',
  CONFIRMEE: 'cyan',
  VALIDEE: 'green',
  A_CORRIGER: 'red',
};

const ETAPES: Record<Exclude<ActionValidation, 'rejeter'>, { depuis: StatutValidation[]; permission: string }> = {
  soumettre: { depuis: ['BROUILLON', 'A_CORRIGER'], permission: 'ASCP_SUBMIT' },
  enregistrer: { depuis: ['SOUMISE'], permission: 'ASCP_REGISTER' },
  confirmer: { depuis: ['ENREGISTREE'], permission: 'ASCP_CONFIRM' },
  valider: { depuis: ['CONFIRMEE'], permission: 'ASCP_VALIDATE' },
};

const PERMISSION_DE_REJET: Partial<Record<StatutValidation, string>> = {
  SOUMISE: 'ASCP_REGISTER',
  ENREGISTREE: 'ASCP_CONFIRM',
  CONFIRMEE: 'ASCP_VALIDATE',
};

const VERROUILLEES: StatutValidation[] = ['SOUMISE', 'ENREGISTREE', 'CONFIRMEE'];

/** Statut d'une fiche, avec repli pour une copie locale antérieure à la chaîne. */
export function statutDe(fiche: object): StatutValidation {
  const f = fiche as { statutValidation?: unknown; valide?: boolean };
  const s = f.statutValidation;
  if (typeof s === 'string' && ORDRE_VALIDATION.concat('A_CORRIGER').includes(s as StatutValidation)) {
    return s as StatutValidation;
  }
  return f.valide ? 'VALIDEE' : 'BROUILLON';
}

export function actionsPossibles(
  statut: StatutValidation,
  permet: (permission: string) => boolean,
): ActionValidation[] {
  const res: ActionValidation[] = [];
  (Object.keys(ETAPES) as (keyof typeof ETAPES)[]).forEach((a) => {
    const e = ETAPES[a];
    if (e.depuis.includes(statut) && permet(e.permission)) res.push(a);
  });
  const rejet = PERMISSION_DE_REJET[statut];
  if (rejet && permet(rejet)) res.push('rejeter');
  return res;
}

/** Une fiche en cours d'examen n'est modifiable que par les relecteurs. */
export function peutModifier(statut: StatutValidation, permet: (permission: string) => boolean): boolean {
  if (!VERROUILLEES.includes(statut)) return true;
  return permet('ASCP_REGISTER') || permet('ASCP_CONFIRM') || permet('ASCP_VALIDATE');
}
