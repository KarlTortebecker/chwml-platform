import 'reflect-metadata';
import { DataSource, IsNull } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import * as dotenv from 'dotenv';
import { User } from '../users/entities/user.entity';
import { Role, RoleCode } from '../acces/entities/role.entity';
import { Permission } from '../acces/entities/permission.entity';
import { RolePermission } from '../acces/entities/role-permission.entity';
import { Menu } from '../acces/entities/menu.entity';
import { UserRoleAssignment } from '../acces/entities/user-role-assignment.entity';
import { Localite } from '../geographie/entities/localite.entity';
import { AccordPartage } from '../gouvernance/entities/accord-partage.entity';
import {
  PERMISSION_CATALOGUE,
  ROLE_CATALOGUE,
  ROLE_PERMISSIONS_MATRIX,
  MENU_CATALOGUE,
} from '../acces/constants/permissions.constants';

dotenv.config();

const ds = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities: [User, Role, Permission, RolePermission, Menu, UserRoleAssignment, Localite, AccordPartage],
  synchronize: true,
});

async function seedPermissions(): Promise<Map<string, Permission>> {
  const repo = ds.getRepository(Permission);
  const parCode = new Map<string, Permission>();
  for (const p of PERMISSION_CATALOGUE) {
    let permission = await repo.findOne({ where: { code: p.code } });
    if (!permission) {
      permission = await repo.save(repo.create(p));
      console.log(`✓  permission ${p.code} créée`);
    }
    parCode.set(p.code, permission);
  }
  return parCode;
}

async function seedRoles(): Promise<Map<RoleCode, Role>> {
  const repo = ds.getRepository(Role);
  const parCode = new Map<RoleCode, Role>();
  for (const r of ROLE_CATALOGUE) {
    let role = await repo.findOne({ where: { code: r.code } });
    if (!role) {
      role = await repo.save(repo.create(r));
      console.log(`✓  rôle ${r.code} créé`);
    }
    parCode.set(r.code, role);
  }
  return parCode;
}

async function seedRolePermissions(
  roles: Map<RoleCode, Role>,
  permissions: Map<string, Permission>,
) {
  const repo = ds.getRepository(RolePermission);
  for (const [roleCode, permissionCodes] of Object.entries(
    ROLE_PERMISSIONS_MATRIX,
  )) {
    const role = roles.get(roleCode as RoleCode)!;
    for (const permissionCode of permissionCodes) {
      const permission = permissions.get(permissionCode)!;
      const exists = await repo.findOne({
        where: { roleId: role.id, permissionId: permission.id },
      });
      if (!exists) {
        await repo.save(
          repo.create({ roleId: role.id, permissionId: permission.id }),
        );
      }
    }
  }
  console.log(
    `✓  matrice role_permissions rejouée (${Object.keys(ROLE_PERMISSIONS_MATRIX).length} rôles)`,
  );
}

async function seedMenu(permissions: Map<string, Permission>) {
  const repo = ds.getRepository(Menu);
  const parCode = new Map<string, Menu>();
  for (const item of MENU_CATALOGUE) {
    let menu = await repo.findOne({ where: { code: item.code } });
    if (!menu) {
      menu = await repo.save(
        repo.create({
          code: item.code,
          libelle: item.libelle,
          icone: item.icone,
          route: item.route,
          ordre: item.ordre,
          parentId: item.parentCode
            ? (parCode.get(item.parentCode)?.id ?? null)
            : null,
          permissionRequiseId: item.permissionCode
            ? (permissions.get(item.permissionCode)?.id ?? null)
            : null,
        }),
      );
      console.log(`✓  menu ${item.code} créé`);
    }
    parCode.set(item.code, menu);
  }
}

async function assignerSiAbsent(userId: string, roleId: string) {
  const repo = ds.getRepository(UserRoleAssignment);
  const exists = await repo.findOne({
    where: { userId, roleId, dateFin: IsNull() },
  });
  if (!exists) {
    await repo.save(repo.create({ userId, roleId }));
  }
}

async function seedUsers(roles: Map<RoleCode, Role>) {
  const repo = ds.getRepository(User);

  const comptes: {
    email: string;
    password: string;
    nom: string;
    prenom: string;
    roleCodes: RoleCode[];
  }[] = [
    {
      email: 'admin@chwml.cm',
      password: 'Admin@CHWML2026!',
      nom: 'CHWML',
      prenom: 'Admin',
      roleCodes: [RoleCode.ADMIN_NATIONAL],
    },
    {
      email: 'karlin@sntpartners.cm',
      password: 'Karlin@CHWML2026!',
      nom: 'TCHOUMI',
      prenom: 'Karlin',
      roleCodes: [RoleCode.ADMIN_NATIONAL],
    },
    // Architecte du projet — cumule administration nationale (usage quotidien)
    // et Unité SIS/audit (pour tester le rôle à accès restreint/masqué).
    {
      email: 'daniel@sntpartners.cm',
      password: 'Daniel@CHWML2026!',
      nom: 'NGANTCHOU',
      prenom: 'Daniel',
      roleCodes: [RoleCode.ADMIN_NATIONAL, RoleCode.UNITE_SIS_AUDIT],
    },
    // Comptes de test E2E — rôles spécifiques pour valider les restrictions RBAC
    {
      email: 'pfr@chwml.cm',
      password: 'PFR@CHWML2026!',
      nom: 'MBARGA',
      prenom: 'Point Focal Région Centre',
      roleCodes: [RoleCode.POINT_FOCAL_REGIONAL],
    },
    {
      email: 'ecd@chwml.cm',
      password: 'ECD@CHWML2026!',
      nom: 'NKOMO',
      prenom: 'ECD District Yaoundé',
      roleCodes: [RoleCode.EQUIPE_CADRE_DISTRICT],
    },
    {
      email: 'partenaire@chwml.cm',
      password: 'Partner@CHWML2026!',
      nom: 'UNICEF',
      prenom: 'Partenaire Technique',
      roleCodes: [RoleCode.PARTENAIRE_TECHNIQUE],
    },
  ];

  for (const c of comptes) {
    let user = await repo.findOne({ where: { email: c.email } });
    if (!user) {
      const passwordHash = await bcrypt.hash(c.password, 12);
      user = await repo.save(
        repo.create({
          email: c.email,
          passwordHash,
          nom: c.nom,
          prenom: c.prenom,
        }),
      );
      console.log(`✓  ${c.email} créé`);
    } else {
      console.log(`⚠  ${c.email} existe déjà — rôles vérifiés/complétés`);
    }
    for (const roleCode of c.roleCodes) {
      await assignerSiAbsent(user.id, roles.get(roleCode)!.id);
    }
  }
}

async function ensureDbPrerequisites() {
  await ds.query("CREATE EXTENSION IF NOT EXISTS postgis");
  await ds.query("CREATE SEQUENCE IF NOT EXISTS ascp_code_seq START 1 INCREMENT 1");
}

async function seed() {
  await ds.initialize();
  await ensureDbPrerequisites();

  const permissions = await seedPermissions();
  const roles = await seedRoles();
  await seedRolePermissions(roles, permissions);
  await seedMenu(permissions);
  await seedUsers(roles);

  await ds.destroy();
  console.log('\n✅ Seed terminé');
}

seed().catch((e) => {
  console.error(e);
  process.exit(1);
});
