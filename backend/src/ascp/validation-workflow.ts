import {
  PERMISSIONS,
  PermissionCode,
} from '../acces/constants/permissions.constants';
import { StatutValidation } from './entities/ascp.entity';

/**
 * Chaîne de validation d'une fiche ASC (manuel de gouvernance §2.3, POS-01) :
 * saisie à l'aire de santé, enregistrement au district, confirmation à la
 * région, validation à la DOSTS. Les trois étapes sont obligatoires pour chaque
 * fiche (réponse de la DOSTS du 03/10/2026) : aucune ne peut être sautée, même
 * par le Gestionnaire national, qui doit les enchaîner une à une.
 *
 *   BROUILLON ──soumettre──▶ SOUMISE ──enregistrer──▶ ENREGISTREE
 *       ▲  ▲                    │                          │
 *       │  └── A_CORRIGER ◀─────┴────── rejeter ───────────┤
 *       │                                                  ▼
 *       └─(correction)       VALIDEE ◀──valider── CONFIRMEE ◀─confirmer
 *
 * Un rejet renvoie la fiche à son auteur (A_CORRIGER, avec motif) ; il la
 * resoumet pour repartir de l'étape district. VALIDEE est terminal : la suite
 * passe par le workflow de demande de modification (§10).
 */
export type EtapeValidation =
  'soumettre' | 'enregistrer' | 'confirmer' | 'valider';
export type ActionValidation = EtapeValidation | 'rejeter';

interface Etape {
  depuis: StatutValidation[];
  vers: StatutValidation;
  permission: PermissionCode;
}

export const ETAPES: Record<EtapeValidation, Etape> = {
  soumettre: {
    depuis: [StatutValidation.BROUILLON, StatutValidation.A_CORRIGER],
    vers: StatutValidation.SOUMISE,
    permission: PERMISSIONS.ASCP_SUBMIT,
  },
  enregistrer: {
    depuis: [StatutValidation.SOUMISE],
    vers: StatutValidation.ENREGISTREE,
    permission: PERMISSIONS.ASCP_REGISTER,
  },
  confirmer: {
    depuis: [StatutValidation.ENREGISTREE],
    vers: StatutValidation.CONFIRMEE,
    permission: PERMISSIONS.ASCP_CONFIRM,
  },
  valider: {
    depuis: [StatutValidation.CONFIRMEE],
    vers: StatutValidation.VALIDEE,
    permission: PERMISSIONS.ASCP_VALIDATE,
  },
};

/** Qui peut rejeter une fiche, selon l'étape où elle attend. */
export const PERMISSION_DE_REJET: Partial<
  Record<StatutValidation, PermissionCode>
> = {
  [StatutValidation.SOUMISE]: PERMISSIONS.ASCP_REGISTER,
  [StatutValidation.ENREGISTREE]: PERMISSIONS.ASCP_CONFIRM,
  [StatutValidation.CONFIRMEE]: PERMISSIONS.ASCP_VALIDATE,
};

/** Fiche en cours d'examen : son auteur ne la modifie plus. */
export const STATUTS_VERROUILLES: StatutValidation[] = [
  StatutValidation.SOUMISE,
  StatutValidation.ENREGISTREE,
  StatutValidation.CONFIRMEE,
];

export type Decision =
  | { ok: true; vers: StatutValidation }
  | { ok: false; raison: 'transition' | 'permission' };

export function decider(
  statut: StatutValidation,
  action: ActionValidation,
  permissions: ReadonlySet<string>,
): Decision {
  if (action === 'rejeter') {
    const requise = PERMISSION_DE_REJET[statut];
    if (!requise) return { ok: false, raison: 'transition' };
    return permissions.has(requise)
      ? { ok: true, vers: StatutValidation.A_CORRIGER }
      : { ok: false, raison: 'permission' };
  }
  const etape = ETAPES[action];
  if (!etape.depuis.includes(statut))
    return { ok: false, raison: 'transition' };
  return permissions.has(etape.permission)
    ? { ok: true, vers: etape.vers }
    : { ok: false, raison: 'permission' };
}

/** Actions que cet utilisateur peut faire maintenant sur une fiche dans cet état. */
export function actionsPossibles(
  statut: StatutValidation,
  permissions: ReadonlySet<string>,
): ActionValidation[] {
  const actions: ActionValidation[] = [
    'soumettre',
    'enregistrer',
    'confirmer',
    'valider',
    'rejeter',
  ];
  return actions.filter((a) => decider(statut, a, permissions).ok);
}

/** Un relecteur (district, région, central) peut corriger une fiche en cours d'examen. */
export function peutModifier(
  statut: StatutValidation,
  permissions: ReadonlySet<string>,
): boolean {
  if (!STATUTS_VERROUILLES.includes(statut)) return true;
  return (
    permissions.has(PERMISSIONS.ASCP_REGISTER) ||
    permissions.has(PERMISSIONS.ASCP_CONFIRM) ||
    permissions.has(PERMISSIONS.ASCP_VALIDATE)
  );
}
