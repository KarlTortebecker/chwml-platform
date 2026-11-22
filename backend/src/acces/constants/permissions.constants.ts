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
  ASCP_SUBMIT: 'ASCP_SUBMIT',
  ASCP_REGISTER: 'ASCP_REGISTER',
  ASCP_CONFIRM: 'ASCP_CONFIRM',
  ASCP_IMPORT: 'ASCP_IMPORT',
  FORMULAIRE_MANAGE: 'FORMULAIRE_MANAGE',
  ASCP_STATS_READ: 'ASCP_STATS_READ',
  USER_CREATE: 'USER_CREATE',
  USER_READ: 'USER_READ',
  USER_UPDATE: 'USER_UPDATE',
  USER_DEACTIVATE: 'USER_DEACTIVATE',
  ACCES_ROLE_ASSIGN: 'ACCES_ROLE_ASSIGN',
  AUDIT_READ: 'AUDIT_READ',
  REFERENTIEL_MANAGE: 'REFERENTIEL_MANAGE',
  ROLE_MANAGE: 'ROLE_MANAGE',
  GEO_READ: 'GEO_READ',
  DEMANDE_CREATE: 'DEMANDE_CREATE',
  DEMANDE_READ: 'DEMANDE_READ',
  DEMANDE_UPDATE: 'DEMANDE_UPDATE',
  DEMANDE_REVIEW: 'DEMANDE_REVIEW',
  DOUBLON_READ: 'DOUBLON_READ',
  DOUBLON_MERGE: 'DOUBLON_MERGE',
  FORMATION_READ: 'FORMATION_READ',
  FORMATION_MANAGE: 'FORMATION_MANAGE',
  INCIDENT_READ: 'INCIDENT_READ',
  INCIDENT_MANAGE: 'INCIDENT_MANAGE',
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
    description:
      'Validation finale d’une fiche, au niveau central (DOSTS) — 3e étape de la chaîne (§6.3, manuel de gouvernance POS-01)',
  },
  {
    code: PERMISSIONS.ASCP_SUBMIT,
    ressource: 'ASCP',
    action: TypeAction.UPDATE,
    description:
      'Soumettre une fiche au district pour enregistrement (aire de santé) — 1re étape de la chaîne',
  },
  {
    code: PERMISSIONS.ASCP_REGISTER,
    ressource: 'ASCP',
    action: TypeAction.UPDATE,
    description:
      'Enregistrer une fiche soumise, ou la rejeter, au niveau du district — 2e étape de la chaîne',
  },
  {
    code: PERMISSIONS.ASCP_CONFIRM,
    ressource: 'ASCP',
    action: TypeAction.UPDATE,
    description:
      'Confirmer une fiche enregistrée, ou la rejeter, au niveau de la région — 3e étape de la chaîne',
  },
  {
    code: PERMISSIONS.ASCP_IMPORT,
    ressource: 'ASCP',
    action: TypeAction.CREATE,
    description:
      'Importer en masse des agents depuis un fichier CSV ou Excel (cahier des charges §6.6, §10), dans son périmètre ; les fiches importées entrent dans la chaîne de validation',
  },
  {
    code: PERMISSIONS.FORMULAIRE_MANAGE,
    ressource: 'FORMULAIRE',
    action: TypeAction.UPDATE,
    description:
      'Modifier le formulaire de la fiche ASC : ajouter, modifier, désactiver des champs et des listes de valeurs, consulter l’historique des versions (cahier des charges §10 ; réunion du 07/10/2026 : Super-administrateur de la DOSTS seul)',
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
    description:
      'Modifier un compte utilisateur et réinitialiser son mot de passe',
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
  {
    code: PERMISSIONS.DOUBLON_READ,
    ressource: 'DOUBLON',
    action: TypeAction.READ,
    description:
      'Consulter la file des doublons candidats et lancer un balayage (§10 — Gestion des ASC)',
  },
  {
    code: PERMISSIONS.DOUBLON_MERGE,
    ressource: 'DOUBLON',
    action: TypeAction.ADMINISTER,
    description:
      'Fusionner deux fiches ASCp ou écarter une paire (§10 — Gestion des ASC, obligatoire)',
  },
  {
    code: PERMISSIONS.GEO_READ,
    ressource: 'GEOGRAPHIE',
    action: TypeAction.READ,
    description:
      'Consulter le référentiel géographique (localités, structures sanitaires) — nécessaire à la saisie §9 section II',
  },
  {
    code: PERMISSIONS.DEMANDE_CREATE,
    ressource: 'DEMANDE',
    action: TypeAction.CREATE,
    description:
      'Soumettre une demande de modification sur une fiche validée (§10 — Workflow)',
  },
  {
    code: PERMISSIONS.DEMANDE_READ,
    ressource: 'DEMANDE',
    action: TypeAction.READ,
    description:
      'Consulter et suivre les demandes de modification soumises (§10 — Workflow, obligatoire)',
  },
  {
    code: PERMISSIONS.DEMANDE_UPDATE,
    ressource: 'DEMANDE',
    action: TypeAction.UPDATE,
    description:
      "Modifier sa propre demande tant qu'elle n'a pas été examinée (§10 — Workflow)",
  },
  {
    code: PERMISSIONS.DEMANDE_REVIEW,
    ressource: 'DEMANDE',
    action: TypeAction.ADMINISTER,
    description:
      'Examiner, accepter ou refuser une demande de modification, au niveau attribut (§10 — Workflow, obligatoire)',
  },
  {
    code: PERMISSIONS.FORMATION_READ,
    ressource: 'FORMATION',
    action: TypeAction.READ,
    description:
      'Consulter le journal de formation des nouveaux utilisateurs (manuel de gouvernance, POS-07)',
  },
  {
    code: PERMISSIONS.FORMATION_MANAGE,
    ressource: 'FORMATION',
    action: TypeAction.CREATE,
    description:
      'Enregistrer une formation au journal de formation (POS-07) : condition préalable à la création du compte',
  },
  {
    code: PERMISSIONS.INCIDENT_READ,
    ressource: 'INCIDENT',
    action: TypeAction.READ,
    description:
      'Consulter le journal des incidents du service d’assistance (POS-08)',
  },
  {
    code: PERMISSIONS.INCIDENT_MANAGE,
    ressource: 'INCIDENT',
    action: TypeAction.ADMINISTER,
    description:
      'Enregistrer, classer, transmettre et résoudre les incidents du service d’assistance (POS-08)',
  },
];

export const ROLE_CATALOGUE: {
  code: RoleCode;
  libelle: string;
  typePerimetre: TypePerimetre;
  masquageChampsSensibles: boolean;
  description: string;
}[] = [
  // Niveau central — Secrétariat technique (DOSTS, CI, CIS)
  {
    code: RoleCode.ADMIN_NATIONAL,
    libelle: 'Gestionnaire national (DOSTS)',
    typePerimetre: TypePerimetre.NATIONAL,
    masquageChampsSensibles: false,
    description:
      'Manuel de gouvernance, tableau 2 : consulte l’ensemble des données, approuve les modifications, exporte à l’échelle nationale, gère la déduplication, la configuration des rôles et les utilisateurs. Profil du Coordinateur national et du Chargé de la qualité des données.',
  },
  {
    code: RoleCode.ADMIN_SYSTEME,
    libelle: 'Administrateur système (CI)',
    typePerimetre: TypePerimetre.NATIONAL,
    masquageChampsSensibles: true,
    description:
      'Manuel de gouvernance, tableau 2 : accès à la plateforme pour la maintenance et aux journaux d’audit ; crée les comptes et modifie rôles et périmètres (POS-05). Sans accès aux fiches nominatives ni droit d’approbation.',
  },
  {
    code: RoleCode.UNITE_SIS_AUDIT,
    libelle: 'Contrôleur qualité (CIS)',
    typePerimetre: TypePerimetre.NATIONAL,
    masquageChampsSensibles: false,
    description:
      'Manuel de gouvernance, tableau 2 : consulte l’ensemble des données pour le contrôle qualité, audite la cohérence et la complétude des fiches, signale les anomalies (doublons, données incomplètes) au Gestionnaire national, sans droit d’approbation.',
  },
  // Niveau régional — DRSP
  {
    code: RoleCode.POINT_FOCAL_REGIONAL,
    libelle: 'Point focal régional (DRSP)',
    typePerimetre: TypePerimetre.REGION,
    masquageChampsSensibles: false,
    description:
      'Manuel de gouvernance, §2.3.2 : supervise sa région, confirme les fiches enregistrées par les districts (2e étape de la chaîne, avant la validation finale à la DOSTS), approuve les nouveaux ASC et la complétude des formations.',
  },
  // Niveau district — ECD
  {
    code: RoleCode.EQUIPE_CADRE_DISTRICT,
    libelle: 'District (Équipe cadre de district)',
    typePerimetre: TypePerimetre.DISTRICT,
    masquageChampsSensibles: false,
    description:
      'Manuel de gouvernance, tableau 2 et POS-01 : consulte les données de son district, enregistre ou rejette les fiches soumises par les aires de santé (1re étape de la chaîne, POS-01), approuve ou refuse leurs demandes de modification, exporte les données de son périmètre.',
  },
  // Niveau aire de santé
  {
    code: RoleCode.RESPONSABLE_FOSA,
    libelle: 'Contributeur (chef d’aire de santé)',
    typePerimetre: TypePerimetre.AIRE_SANTE,
    masquageChampsSensibles: false,
    description:
      'Manuel de gouvernance, §2.3.4 : saisit les nouvelles fiches, les soumet au district et soumet les demandes de modification pour les ASC de son aire de santé, consulte les données de sa zone et suit ses soumissions, sans pouvoir approuver directement les changements. Code historique : RESPONSABLE_FOSA.',
  },
  // Tous niveaux
  {
    code: RoleCode.PARTENAIRE_TECHNIQUE,
    libelle: 'Utilisateur en lecture (données agrégées)',
    typePerimetre: TypePerimetre.CONFIGURABLE,
    masquageChampsSensibles: true,
    description:
      'Manuel de gouvernance, tableau 2 et §2.6 : consulte les données agrégées et anonymisées selon les paramètres définis par l’administrateur ; sert aussi aux partenaires signataires d’une convention de partage. Code historique : PARTENAIRE_TECHNIQUE.',
  },
];

export const ROLE_PERMISSIONS_MATRIX: Record<RoleCode, PermissionCode[]> = {
  [RoleCode.ADMIN_NATIONAL]: [
    PERMISSIONS.ASCP_CREATE,
    PERMISSIONS.ASCP_READ,
    PERMISSIONS.ASCP_UPDATE,
    PERMISSIONS.ASCP_VALIDATE,
    PERMISSIONS.ASCP_SUBMIT,
    PERMISSIONS.ASCP_REGISTER,
    PERMISSIONS.ASCP_CONFIRM,
    PERMISSIONS.ASCP_IMPORT,
    PERMISSIONS.FORMULAIRE_MANAGE,
    PERMISSIONS.ASCP_STATS_READ,
    PERMISSIONS.USER_CREATE,
    PERMISSIONS.USER_READ,
    PERMISSIONS.USER_UPDATE,
    PERMISSIONS.USER_DEACTIVATE,
    PERMISSIONS.ACCES_ROLE_ASSIGN,
    PERMISSIONS.AUDIT_READ,
    PERMISSIONS.REFERENTIEL_MANAGE,
    PERMISSIONS.ROLE_MANAGE,
    PERMISSIONS.GEO_READ,
    PERMISSIONS.DEMANDE_CREATE,
    PERMISSIONS.DEMANDE_READ,
    PERMISSIONS.DEMANDE_UPDATE,
    PERMISSIONS.DEMANDE_REVIEW,
    PERMISSIONS.DOUBLON_READ,
    PERMISSIONS.DOUBLON_MERGE,
    PERMISSIONS.FORMATION_READ,
    PERMISSIONS.FORMATION_MANAGE,
    PERMISSIONS.INCIDENT_READ,
    PERMISSIONS.INCIDENT_MANAGE,
  ],
  [RoleCode.ADMIN_SYSTEME]: [
    PERMISSIONS.USER_CREATE,
    PERMISSIONS.USER_READ,
    PERMISSIONS.USER_UPDATE,
    PERMISSIONS.USER_DEACTIVATE,
    PERMISSIONS.ACCES_ROLE_ASSIGN,
    PERMISSIONS.ROLE_MANAGE,
    PERMISSIONS.AUDIT_READ,
    PERMISSIONS.REFERENTIEL_MANAGE,
    PERMISSIONS.GEO_READ,
    PERMISSIONS.ASCP_STATS_READ,
    // Il crée les comptes (USER_CREATE) mais n'atteste pas les formations : le contrôle de POS-07 reste indépendant.
    PERMISSIONS.FORMATION_READ,
    PERMISSIONS.INCIDENT_READ,
    PERMISSIONS.INCIDENT_MANAGE,
  ],
  [RoleCode.UNITE_SIS_AUDIT]: [
    PERMISSIONS.ASCP_READ,
    PERMISSIONS.ASCP_STATS_READ,
    PERMISSIONS.AUDIT_READ,
    PERMISSIONS.DEMANDE_READ,
    PERMISSIONS.DOUBLON_READ,
    PERMISSIONS.FORMATION_READ,
    PERMISSIONS.INCIDENT_READ,
    PERMISSIONS.GEO_READ,
  ],
  [RoleCode.POINT_FOCAL_REGIONAL]: [
    PERMISSIONS.ASCP_READ,
    PERMISSIONS.ASCP_CONFIRM,
    PERMISSIONS.ASCP_STATS_READ,
    PERMISSIONS.GEO_READ,
    PERMISSIONS.DEMANDE_READ,
    PERMISSIONS.DEMANDE_REVIEW,
    PERMISSIONS.DOUBLON_READ,
    PERMISSIONS.FORMATION_READ,
    PERMISSIONS.FORMATION_MANAGE,
  ],
  [RoleCode.EQUIPE_CADRE_DISTRICT]: [
    PERMISSIONS.ASCP_CREATE,
    PERMISSIONS.ASCP_READ,
    PERMISSIONS.ASCP_UPDATE,
    PERMISSIONS.ASCP_REGISTER,
    PERMISSIONS.ASCP_SUBMIT,
    PERMISSIONS.ASCP_STATS_READ,
    PERMISSIONS.GEO_READ,
    PERMISSIONS.DEMANDE_CREATE,
    PERMISSIONS.DEMANDE_READ,
    PERMISSIONS.DEMANDE_UPDATE,
    PERMISSIONS.DEMANDE_REVIEW,
    PERMISSIONS.DOUBLON_READ,
    PERMISSIONS.DOUBLON_MERGE,
  ],
  [RoleCode.RESPONSABLE_FOSA]: [
    PERMISSIONS.ASCP_CREATE,
    PERMISSIONS.ASCP_READ,
    PERMISSIONS.ASCP_UPDATE,
    PERMISSIONS.ASCP_SUBMIT,
    PERMISSIONS.GEO_READ,
    PERMISSIONS.DEMANDE_CREATE,
    PERMISSIONS.DEMANDE_READ,
    PERMISSIONS.DEMANDE_UPDATE,
  ],
  [RoleCode.PARTENAIRE_TECHNIQUE]: [PERMISSIONS.ASCP_STATS_READ],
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
    // S17 — mêmes permissions que /ascp/stats : les indicateurs (dont les
    // 3 prévus en carte, rendus en barres faute de fond de carte Cameroun)
    // sont eux aussi de l'agrégat non nominatif.
    code: 'ANALYTIQUE',
    libelle: 'Tableaux de bord analytiques',
    icone: 'bar-chart',
    route: '/analytique',
    ordre: 2,
    parentCode: null,
    permissionCode: PERMISSIONS.ASCP_STATS_READ,
  },
  {
    // Intégration du SIG-ASC du Dr Wasnyo (réunion DOSTS du 09/10/2026) :
    // section dédiée, réservée aux utilisateurs connectés, droits des tableaux de bord.
    code: 'GEOSPATIAL',
    libelle: 'Analyse géospatiale',
    icone: 'global',
    route: '/geospatial',
    ordre: 2,
    parentCode: null,
    permissionCode: PERMISSIONS.ASCP_STATS_READ,
  },
  // Les routes ci-dessous sont celles du routeur React (frontend/src/App.tsx),
  // qui consomme ce catalogue depuis GET /acces/menu : toute divergence rend
  // l'entrée de menu muette (redirection vers /dashboard par la route `*`).
  {
    code: 'ASCP',
    libelle: 'Registre ASC',
    icone: 'team',
    route: '/agents',
    ordre: 2,
    parentCode: null,
    permissionCode: PERMISSIONS.ASCP_READ,
  },
  // Catalogue volontairement plat : une entrée porteuse d'enfants devient un
  // sous-menu déroulant dans Ant Design et cesse d'être cliquable — « Registre
  // ASCp » ne serait plus navigable. La création d'une fiche reste accessible
  // par le bouton de la page de liste.
  {
    code: 'UTILISATEURS',
    libelle: 'Utilisateurs',
    icone: 'user',
    route: '/utilisateurs',
    ordre: 3,
    parentCode: null,
    permissionCode: PERMISSIONS.USER_READ,
  },
  {
    code: 'ROLES',
    libelle: 'Rôles & Permissions',
    icone: 'safety-certificate',
    route: '/admin/roles',
    ordre: 4,
    parentCode: null,
    permissionCode: PERMISSIONS.ROLE_MANAGE,
  },
  {
    code: 'DEMANDES',
    libelle: 'Demandes de modification',
    icone: 'file-sync',
    route: '/demandes',
    ordre: 5,
    parentCode: null,
    permissionCode: PERMISSIONS.DEMANDE_READ,
  },
  {
    code: 'IMPORT_ASCP',
    libelle: 'Import des agents',
    icone: 'upload',
    route: '/import-agents',
    ordre: 3,
    parentCode: null,
    permissionCode: PERMISSIONS.ASCP_IMPORT,
  },
  {
    code: 'FORMULAIRE',
    libelle: 'Outil de collecte',
    icone: 'form',
    route: '/admin/formulaire',
    ordre: 6,
    parentCode: null,
    permissionCode: PERMISSIONS.FORMULAIRE_MANAGE,
  },
  {
    code: 'LOCALITES',
    libelle: 'Référentiel géographique',
    icone: 'environment',
    route: '/admin/localites',
    ordre: 6,
    parentCode: null,
    permissionCode: PERMISSIONS.REFERENTIEL_MANAGE,
  },
  {
    code: 'DOUBLONS',
    libelle: 'Doublons',
    icone: 'usergroup-delete',
    route: '/doublons',
    ordre: 5,
    parentCode: null,
    permissionCode: PERMISSIONS.DOUBLON_READ,
  },
  {
    code: 'GOUVERNANCE',
    libelle: 'Gouvernance des attributs',
    icone: 'audit',
    route: '/admin/gouvernance',
    ordre: 6,
    parentCode: null,
    permissionCode: PERMISSIONS.ROLE_MANAGE,
  },
  {
    code: 'FORMATIONS',
    libelle: 'Journal de formation',
    icone: 'read',
    route: '/admin/formations',
    ordre: 6,
    parentCode: null,
    permissionCode: PERMISSIONS.FORMATION_READ,
  },
  {
    code: 'INCIDENTS',
    libelle: 'Journal des incidents',
    icone: 'customer-service',
    route: '/admin/incidents',
    ordre: 7,
    parentCode: null,
    permissionCode: PERMISSIONS.INCIDENT_READ,
  },
  {
    code: 'AUDIT',
    libelle: "Journal d'audit",
    icone: 'file-search',
    route: '/audit',
    ordre: 7,
    parentCode: null,
    permissionCode: PERMISSIONS.AUDIT_READ,
  },
];
