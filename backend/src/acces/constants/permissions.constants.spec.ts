import { RoleCode } from '../entities/role.entity';
import {
  PERMISSION_CATALOGUE,
  PERMISSIONS,
  ROLE_CATALOGUE,
  ROLE_PERMISSIONS_MATRIX,
} from './permissions.constants';

const a = (role: RoleCode, permission: string) =>
  (ROLE_PERMISSIONS_MATRIX[role] as string[]).includes(permission);

/**
 * Garde-fous de la pyramide du manuel de gouvernance (§2.3, tableau 2, POS-01
 * et POS-05) : si l'un d'eux casse, la matrice ne respecte plus le manuel.
 */
describe('matrice des profils — manuel de gouvernance', () => {
  it('chaque rôle du catalogue a une entrée dans la matrice, et chaque permission citée existe', () => {
    const codesPermission = new Set(PERMISSION_CATALOGUE.map((p) => p.code));
    for (const role of ROLE_CATALOGUE) {
      const permissions = ROLE_PERMISSIONS_MATRIX[role.code];
      expect(permissions).toBeDefined();
      for (const p of permissions) expect(codesPermission.has(p)).toBe(true);
    }
  });

  it('le contributeur (chef d’aire) soumet des fiches et des demandes mais n’approuve rien', () => {
    const r = RoleCode.RESPONSABLE_FOSA;
    expect(a(r, PERMISSIONS.ASCP_CREATE)).toBe(true);
    expect(a(r, PERMISSIONS.DEMANDE_CREATE)).toBe(true);
    expect(a(r, PERMISSIONS.ASCP_VALIDATE)).toBe(false);
    expect(a(r, PERMISSIONS.DEMANDE_REVIEW)).toBe(false);
    expect(a(r, PERMISSIONS.ACCES_ROLE_ASSIGN)).toBe(false);
  });

  it('le district enregistre les fiches soumises, approuve les demandes de son périmètre et en exporte les données', () => {
    const r = RoleCode.EQUIPE_CADRE_DISTRICT;
    expect(a(r, PERMISSIONS.ASCP_REGISTER)).toBe(true);
    expect(a(r, PERMISSIONS.DEMANDE_REVIEW)).toBe(true);
    expect(a(r, PERMISSIONS.ASCP_STATS_READ)).toBe(true);
    expect(a(r, PERMISSIONS.ASCP_VALIDATE)).toBe(false);
  });

  it('le point focal régional confirme à l’étape intermédiaire, sans valider ni créer', () => {
    const r = RoleCode.POINT_FOCAL_REGIONAL;
    expect(a(r, PERMISSIONS.ASCP_CONFIRM)).toBe(true);
    expect(a(r, PERMISSIONS.DEMANDE_REVIEW)).toBe(true);
    expect(a(r, PERMISSIONS.ASCP_VALIDATE)).toBe(false);
    expect(a(r, PERMISSIONS.ASCP_CREATE)).toBe(false);
  });

  it('le contrôleur qualité consulte tout et signale, sans approuver ni fusionner', () => {
    const r = RoleCode.UNITE_SIS_AUDIT;
    expect(a(r, PERMISSIONS.ASCP_READ)).toBe(true);
    expect(a(r, PERMISSIONS.DOUBLON_READ)).toBe(true);
    expect(a(r, PERMISSIONS.ASCP_VALIDATE)).toBe(false);
    expect(a(r, PERMISSIONS.DEMANDE_REVIEW)).toBe(false);
    expect(a(r, PERMISSIONS.DOUBLON_MERGE)).toBe(false);
    expect(a(r, PERMISSIONS.ASCP_UPDATE)).toBe(false);
  });

  it('l’administrateur système gère comptes et audit, sans voir ni approuver de fiches nominatives', () => {
    const r = RoleCode.ADMIN_SYSTEME;
    expect(a(r, PERMISSIONS.USER_CREATE)).toBe(true);
    expect(a(r, PERMISSIONS.ACCES_ROLE_ASSIGN)).toBe(true);
    expect(a(r, PERMISSIONS.AUDIT_READ)).toBe(true);
    for (const p of [
      PERMISSIONS.ASCP_READ,
      PERMISSIONS.ASCP_CREATE,
      PERMISSIONS.ASCP_UPDATE,
      PERMISSIONS.ASCP_VALIDATE,
      PERMISSIONS.DEMANDE_REVIEW,
    ])
      expect(a(r, p)).toBe(false);
  });

  it('seuls le gestionnaire national et l’administrateur système changent rôles et périmètres (POS-05)', () => {
    const habilites = Object.values(RoleCode).filter((r) =>
      a(r, PERMISSIONS.ACCES_ROLE_ASSIGN),
    );
    expect(habilites.sort()).toEqual(
      [RoleCode.ADMIN_NATIONAL, RoleCode.ADMIN_SYSTEME].sort(),
    );
  });

  it('l’import en masse est réservé au gestionnaire national', () => {
    const detenteurs = ROLE_CATALOGUE.filter((r) =>
      a(r.code, PERMISSIONS.ASCP_IMPORT),
    ).map((r) => r.code);
    expect(detenteurs).toEqual([RoleCode.ADMIN_NATIONAL]);
  });

  it('seul le gestionnaire national (Super-administrateur DOSTS) modifie le formulaire', () => {
    const detenteurs = ROLE_CATALOGUE.filter((r) =>
      a(r.code, PERMISSIONS.FORMULAIRE_MANAGE),
    ).map((r) => r.code);
    expect(detenteurs).toEqual([RoleCode.ADMIN_NATIONAL]);
  });

  it('l’utilisateur en lecture ne voit que des données agrégées, masquées', () => {
    expect(ROLE_PERMISSIONS_MATRIX[RoleCode.PARTENAIRE_TECHNIQUE]).toEqual([
      PERMISSIONS.ASCP_STATS_READ,
    ]);
    const role = ROLE_CATALOGUE.find(
      (r) => r.code === RoleCode.PARTENAIRE_TECHNIQUE,
    );
    expect(role?.masquageChampsSensibles).toBe(true);
  });
});

describe('journal de formation — séparation des rôles (POS-07)', () => {
  it('l’administrateur système crée les comptes mais n’atteste pas les formations', () => {
    const r = RoleCode.ADMIN_SYSTEME;
    expect(a(r, PERMISSIONS.USER_CREATE)).toBe(true);
    expect(a(r, PERMISSIONS.FORMATION_READ)).toBe(true);
    expect(a(r, PERMISSIONS.FORMATION_MANAGE)).toBe(false);
  });

  it('le point focal régional enregistre des formations sans créer de compte', () => {
    const r = RoleCode.POINT_FOCAL_REGIONAL;
    expect(a(r, PERMISSIONS.FORMATION_MANAGE)).toBe(true);
    expect(a(r, PERMISSIONS.USER_CREATE)).toBe(false);
    expect(a(r, PERMISSIONS.INCIDENT_READ)).toBe(false);
  });

  it('le contrôleur qualité consulte les deux journaux sans les modifier', () => {
    const r = RoleCode.UNITE_SIS_AUDIT;
    expect(a(r, PERMISSIONS.FORMATION_READ)).toBe(true);
    expect(a(r, PERMISSIONS.INCIDENT_READ)).toBe(true);
    expect(a(r, PERMISSIONS.FORMATION_MANAGE)).toBe(false);
    expect(a(r, PERMISSIONS.INCIDENT_MANAGE)).toBe(false);
  });
});
