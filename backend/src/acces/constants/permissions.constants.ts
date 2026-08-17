import { RoleCode, TypePerimetre } from '../entities/role.entity';
import { TypeAction } from '../entities/permission.entity';

/**
 * Catalogue source de vérité pour le RBAC : permissions, rôles, matrice
 * rôle↔permission et arborescence de menu. Consommé à la fois par
 * @RequirePermissions() (codes typés) et par database/seed.ts (rejoue ce
 * catalogue en base) — un seul endroit à modifier pour faire évoluer les
 * droits, pas de duplication code/DB.
 */

export const PERMISSIONS = {
  ASCP_CREATE: 'ASCP_CREATE',
  ASCP_READ: 'ASCP_READ',
  ASCP_UPDATE: 'ASCP_UPDATE',
  ASCP_VALIDATE: 'ASCP_VALIDATE',
  ASCP_STATS_READ: 'ASCP_STATS_READ',
  USER_CREATE: 'USER_CREATE',
  USER_READ: 'USER_READ',
  USER_UPDATE: 'USER_UPDATE',
  USER_DEACTIVATE: 'USER_DEACTIVATE',
  ACCES_ROLE_ASSIGN: 'ACCES_ROLE_ASSIGN',
  AUDIT_READ: 'AUDIT_READ',
  REFERENTIEL_MANAGE: 'REFERENTIEL_MANAGE',
  ROLE_MANAGE: 'ROLE_MANAGE',
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const PERMISSION_CATALOGUE: {
  code: PermissionCode;
  ressource: string;
  action: TypeAction;
  description: string;
}[] = [
  {
    code: PERMISSIONS.ASCP_CREATE,
    ressource: 'ASCP',
    action: TypeAction.CREATE,
    description: 'Créer une fiche ASCp (§6.2)',
  },
  {
    code: PERMISSIONS.ASCP_READ,
    ressource: 'ASCP',
    action: TypeAction.READ,
    description: 'Consulter et rechercher les fiches ASCp (§6.4)',
  },
  {
    code: PERMISSIONS.ASCP_UPDATE,
    ressource: 'ASCP',
    action: TypeAction.UPDATE,
    description: 'Mettre à jour une fiche ASCp (§6.2)',
  },
  {
    code: PERMISSIONS.ASCP_VALIDATE,
    ressource: 'ASCP',
    action: TypeAction.UPDATE,
    description: 'Valider / rejeter une fiche ASCp (§6.3)',
  },
  {
    code: PERMISSIONS.ASCP_STATS_READ,
    ressource: 'ASCP',
    action: TypeAction.READ,
    description: 'Consulter les tableaux de bord et exports agrégés (§6.7)',
  },
  {
    code: PERMISSIONS.USER_CREATE,
    ressource: 'UTILISATEUR',
    action: TypeAction.CREATE,
    description: 'Créer un compte utilisateur (§6.1)',
  },
  {
    code: PERMISSIONS.USER_READ,
    ressource: 'UTILISATEUR',
    action: TypeAction.READ,
    description: 'Consulter la liste des utilisateurs',
  },
  {
    code: PERMISSIONS.USER_UPDATE,
    ressource: 'UTILISATEUR',
    action: TypeAction.UPDATE,
    description: 'Modifier un compte utilisateur et réinitialiser son mot de passe',
  },
  {
    code: PERMISSIONS.USER_DEACTIVATE,
    ressource: 'UTILISATEUR',
    action: TypeAction.UPDATE,
    description: 'Activer / désactiver un compte utilisateur',
  },
  {
    code: PERMISSIONS.ACCES_ROLE_ASSIGN,
    ressource: 'ACCES',
    action: TypeAction.ADMINISTER,
    description: 'Affecter/révoquer un rôle à un utilisateur (§6.1)',
  },
  {
    code: PERMISSIONS.AUDIT_READ,
    ressource: 'AUDIT',
    action: TypeAction.READ,
    description:
      "Consulter le journal d'audit et les métriques (§5 proposition, ligne Unité SIS/audit)",
  },
  {
    code: PERMISSIONS.REFERENTIEL_MANAGE,
    ressource: 'REFERENTIEL',
    action: TypeAction.ADMINISTER,
    description:
      'Gérer les référentiels géographiques et catalogues (Localite, StructureSanitaire, ModuleFormation, Ressource)',
  },
  {
    code: PERMISSIONS.ROLE_MANAGE,
    ressource: 'ROLE',
    action: TypeAction.ADMINISTER,
    description:
      'Créer, modifier et supprimer des rôles applicatifs, et gérer leurs permissions',
  },
];

export const ROLE_CATALOGUE: {
  code: RoleCode;
  libelle: string;
  typePerimetre: TypePerimetre;
  masquageChampsSensibles: boolean;
  description: string;
}[] = [
  {
    code: RoleCode.ADMIN_NATIONAL,
    libelle: 'Administrateur national (MINSANTE/DOSTS)',
    typePerimetre: TypePerimetre.NATIONAL,
    masquageChampsSensibles: false,
    description:
      'Accès complet : création/modification/suppression logique, gestion des rôles, exports nationaux, audit (§5 proposition)',
  },
  {
    code: RoleCode.POINT_FOCAL_REGIONAL,
    libelle: 'Point focal régional',
    typePerimetre: TypePerimetre.REGION,
    masquageChampsSensibles: false,
    description:
      'Consultation et validation des fiches, export régional, tableaux de bord régionaux (§5 proposition)',
  },
  {
    code: RoleCode.EQUIPE_CADRE_DISTRICT,
    libelle: 'Équipe Cadre de District (ECD)',
    typePerimetre: TypePerimetre.DISTRICT,
    masquageChampsSensibles: false,
    description:
      'Création et mise à jour des fiches ASCp de son ressort, validation locale, gestion des doublons (§5 proposition)',
  },
  {
    code: RoleCode.RESPONSABLE_FOSA,
    libelle: 'Responsable de formation sanitaire (FOSA)',
    typePerimetre: TypePerimetre.FOSA,
    masquageChampsSensibles: false,
    description:
      'Consultation des ASCp rattachés à sa FOSA, mise à jour des données opérationnelles (§5 proposition)',
  },
  {
    code: RoleCode.PARTENAIRE_TECHNIQUE,
    libelle: 'Partenaire technique et financier',
    typePerimetre: TypePerimetre.CONFIGURABLE,
    masquageChampsSensibles: true,
    description:
      'Consultation restreinte selon convention de partage, export agrégé non nominatif (§5 proposition)',
  },
  {
    code: RoleCode.UNITE_SIS_AUDIT,
    libelle: 'Unité SIS/IT et audit (CIS, CI)',
    typePerimetre: TypePerimetre.NATIONAL,
    masquageChampsSensibles: true,
    description:
      'Lecture seule du journal d’audit et des métriques de performance, sans accès aux champs nominatifs sensibles (§5 proposition)',
  },
];

export const ROLE_PERMISSIONS_MATRIX: Record<RoleCode, PermissionCode[]> = {
  [RoleCode.ADMIN_NATIONAL]: [
    PERMISSIONS.ASCP_CREATE,
    PERMISSIONS.ASCP_READ,
    PERMISSIONS.ASCP_UPDATE,
    PERMISSIONS.ASCP_VALIDATE,
    PERMISSIONS.ASCP_STATS_READ,
    PERMISSIONS.USER_CREATE,
    PERMISSIONS.USER_READ,
    PERMISSIONS.USER_UPDATE,
    PERMISSIONS.USER_DEACTIVATE,
    PERMISSIONS.ACCES_ROLE_ASSIGN,
    PERMISSIONS.AUDIT_READ,
    PERMISSIONS.REFERENTIEL_MANAGE,
    PERMISSIONS.ROLE_MANAGE,
  ],
  [RoleCode.POINT_FOCAL_REGIONAL]: [
    PERMISSIONS.ASCP_READ,
    PERMISSIONS.ASCP_VALIDATE,
    PERMISSIONS.ASCP_STATS_READ,
  ],
  [RoleCode.EQUIPE_CADRE_DISTRICT]: [
    PERMISSIONS.ASCP_CREATE,
    PERMISSIONS.ASCP_READ,
    PERMISSIONS.ASCP_UPDATE,
  ],
  [RoleCode.RESPONSABLE_FOSA]: [PERMISSIONS.ASCP_READ, PERMISSIONS.ASCP_UPDATE],
  [RoleCode.PARTENAIRE_TECHNIQUE]: [PERMISSIONS.ASCP_STATS_READ],
  [RoleCode.UNITE_SIS_AUDIT]: [
    PERMISSIONS.AUDIT_READ,
    PERMISSIONS.ASCP_STATS_READ,
  ],
};

export const MENU_CATALOGUE: {
  code: string;
  libelle: string;
  icone: string | null;
  route: string | null;
  ordre: number;
  parentCode: string | null;
  permissionCode: PermissionCode | null;
}[] = [
  {
    code: 'DASHBOARD',
    libelle: 'Tableau de bord',
    icone: 'dashboard',
    route: '/dashboard',
    ordre: 1,
    parentCode: null,
    permissionCode: PERMISSIONS.ASCP_STATS_READ,
  },
  {
    code: 'ASCP',
    libelle: 'Registre ASCp',
    icone: 'team',
    route: '/ascp',
    ordre: 2,
    parentCode: null,
    permissionCode: PERMISSIONS.ASCP_READ,
  },
  {
    code: 'ASCP_NOUVEAU',
    libelle: 'Nouvel ASCp',
    icone: 'user-add',
    route: '/ascp/nouveau',
    ordre: 1,
    parentCode: 'ASCP',
    permissionCode: PERMISSIONS.ASCP_CREATE,
  },
  {
    code: 'REFERENTIELS',
    libelle: 'Référentiels',
    icone: 'apartment',
    route: '/referentiels',
    ordre: 3,
    parentCode: null,
    permissionCode: PERMISSIONS.REFERENTIEL_MANAGE,
  },
  {
    code: 'UTILISATEURS',
    libelle: 'Utilisateurs & rôles',
    icone: 'safety-certificate',
    route: '/utilisateurs',
    ordre: 4,
    parentCode: null,
    permissionCode: PERMISSIONS.USER_READ,
  },
  {
    code: 'AUDIT',
    libelle: "Journal d'audit",
    icone: 'file-search',
    route: '/audit',
    ordre: 5,
    parentCode: null,
    permissionCode: PERMISSIONS.AUDIT_READ,
  },
];
