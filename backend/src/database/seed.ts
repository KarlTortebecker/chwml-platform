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
import { ModuleFormation } from '../referentiels/entities/module-formation.entity';
import { ChampBaseConfig } from '../formulaire/entities/champ-base-config.entity';
import {
  CLE_CHAMP_ORGANISATION,
  ORGANISATIONS_CONTRACTUELLES,
} from '../formulaire/organisations-contractuelles';
import {
  Ressource,
  CategorieRessource,
} from '../referentiels/entities/ressource.entity';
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
  entities: [
    User,
    Role,
    Permission,
    RolePermission,
    Menu,
    UserRoleAssignment,
    Localite,
    AccordPartage,
    ModuleFormation,
    Ressource,
    ChampBaseConfig,
  ],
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
    } else if (
      role.libelle !== r.libelle ||
      role.typePerimetre !== r.typePerimetre ||
      role.masquageChampsSensibles !== r.masquageChampsSensibles ||
      role.description !== r.description
    ) {
      // Les rôles du catalogue suivent le manuel de gouvernance : le code est
      // la source de vérité. Les rôles créés depuis l'administration ne sont
      // pas dans le catalogue et ne sont jamais touchés.
      await repo.update(role.id, {
        libelle: r.libelle,
        typePerimetre: r.typePerimetre,
        masquageChampsSensibles: r.masquageChampsSensibles,
        description: r.description,
      });
      Object.assign(role, r);
      console.log(`✓  rôle ${r.code} aligné sur le catalogue`);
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
    // Permissions en trop : retirées pour les rôles du catalogue seulement.
    const attendues = new Set(
      permissionCodes.map((c) => permissions.get(c)!.id),
    );
    const enTrop = (await repo.find({ where: { roleId: role.id } })).filter(
      (rp) => !attendues.has(rp.permissionId),
    );
    if (enTrop.length) {
      await repo.remove(enTrop);
      console.log(`✓  ${roleCode} : ${enTrop.length} permission(s) retirée(s)`);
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
    const valeurs = {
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
    };
    if (!menu) {
      menu = await repo.save(repo.create({ code: item.code, ...valeurs }));
      console.log(`✓  menu ${item.code} créé`);
    } else {
      // Ré-appliqué à chaque seed : sans ça, une entrée déjà en base garde sa
      // route d'origine même si MENU_CATALOGUE change, et un item de menu
      // pointant vers une route qui n'existe plus fait boucler AppLayout
      // (redirection silencieuse par la route `*`, voir commentaire plus haut).
      await repo.update(menu.id, valeurs);
      Object.assign(menu, valeurs);
    }
    parCode.set(item.code, menu);
  }
  // Retire du menu les codes qui n'existent plus dans MENU_CATALOGUE (ex.
  // ancienne structure REFERENTIELS/ASCP_NOUVEAU) — sinon ils restent
  // navigables vers une route morte.
  const codesActuels = new Set(MENU_CATALOGUE.map((m) => m.code));
  const tousLesMenus = await repo.find();
  const obsoletes = tousLesMenus.filter((m) => !codesActuels.has(m.code));
  if (obsoletes.length) {
    await repo.remove(obsoletes);
    console.log(
      `✓  menu obsolète supprimé : ${obsoletes.map((m) => m.code).join(', ')}`,
    );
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

// Cahier des charges §9, note sous la question 44 — « Liste de base des
// modules pour Q44 à Q47 », reprise telle quelle (référentiel fixe, pas de
// CRUD admin prévu contrairement à Localite/StructureSanitaire qui dépendent
// de la synchronisation MFL — voir S11/S16).
const MODULES_FORMATION_BASE: string[] = [
  'Généralités sur les interventions sous directives communautaires',
  'Communication pour le changement social et comportemental',
  'Prise en charge communautaire du paludisme',
  'Diarrhée',
  'Wash',
  'Prise en charge des maladies respiratoires',
  'Lutte contre la tuberculose, le VIH et les IST en communauté',
  "Santé de l'enfant et vaccination",
  'Santé de la mère et planning familial',
  'Santé du nouveau-né et enregistrement des naissances',
  'Nutrition',
  'Violences basées sur le genre et violences sur les enfants, prévention du harcèlement, exploitation et abus sexuels',
  'Prévention de la Covid-19',
  'Dépistage des maladies chroniques en communauté, hypertension et diabète',
  'Surveillance des décès maternels, périnatals et ripostes en communauté',
  'Surveillance à base communautaire',
  'Gestion des approvisionnements de stocks des médicaments et intrants',
  'Soins mère kangourou en communauté',
  'Égalité de genre et droits humains',
  'RMAC',
  // Module de l'outil de collecte de la DOSTS, absent de la liste du CdC.
  'Diagnostic communautaire',
  'Autres (à préciser)',
];

async function seedModulesFormation() {
  const repo = ds.getRepository(ModuleFormation);
  for (const libelle of MODULES_FORMATION_BASE) {
    const exists = await repo.findOne({ where: { libelle } });
    if (!exists) {
      await repo.save(repo.create({ libelle }));
      console.log(`✓  module de formation "${libelle}" créé`);
    }
  }
}

// Cahier des charges §9, champ 48 « EQUIPEMENTS » — liste de cases à cocher
// reprise telle quelle (page 14 du CdC).
const EQUIPEMENTS_BASE: string[] = [
  'Sac',
  'Thermomètre',
  'Kit de lavage des mains (1 kit tous les 2 mois : savon, stérilisant, mouchoirs)',
  'Caisse de conservation des médicaments',
  'Registres et fiches',
  "Boîte à images intégrée de l'ASC polyvalent",
  'Mégaphone',
  'Piles alcalines (paires de piles)',
  'Téléphone',
  'Puce téléphonique',
  'Supports de collecte de données et de gestion des intrants',
  'Bics bleus',
  'Bic rouge',
  'Crayon de papier',
  'Taille-crayon',
  'Gomme',
  "Gilet d'identification (chasuble)",
  "Badge d'identification",
  'Botte',
  'Aides-mémoires',
  'Calendrier vaccinal',
  'Boîte de sécurité',
  'Manteau imperméable',
  'Lampe solaire',
  'Tensiomètre électronique',
  'Glucomètre',
  'Pèse-personne',
  'Minuteur',
  'MUAC',
  'Poche kangourou',
  'Tablette',
  // Choix de l'outil de collecte de la DOSTS, absents de la liste du CdC.
  'Registre de communication',
  'Registre de consultation',
  'Manuel de formation',
  'Pénis artificiel',
  'Vélo',
  'Moto',
  'Autres (à préciser)',
];

// §9, champ 49 « INTRANTS ET MEDICAMENTS DE BASE FOURNIS A L'ASC ».
const INTRANTS_BASE: string[] = [
  'SRO',
  'Zinc',
  'Fer + Acide folique',
  'Vitamine A',
  'Amoxicilline',
  'Mébendazole',
  'Préservatifs féminins',
  'Pilules injectables',
  'TDR Palu',
  'ASAQ/AL',
  'Artésunate 100 mg suppositoire',
  'Paracétamol',
  // Choix de l'outil de collecte de la DOSTS, absents de la liste du CdC.
  'Artésunate 50 mg suppositoire',
  'Artésunate 200 mg suppositoire',
  'Préservatifs masculins',
  'Cache-nez',
  'Gants de soins',
];

async function seedRessources() {
  const repo = ds.getRepository(Ressource);
  const listes: [CategorieRessource, string[]][] = [
    [CategorieRessource.EQUIPEMENT, EQUIPEMENTS_BASE],
    [CategorieRessource.INTRANT, INTRANTS_BASE],
  ];
  for (const [categorie, noms] of listes) {
    for (const nom of noms) {
      const exists = await repo.findOne({ where: { nom } });
      if (!exists) {
        await repo.save(repo.create({ nom, categorie }));
        console.log(`✓  ressource ${categorie} "${nom}" créée`);
      }
    }
  }
}

/**
 * Liste des organisations contractuelles (DOSTS, 08/10/2026) : le champ
 * « organisation signataire » passe de texte libre à liste fermée. N'est posée que
 * si le champ n'a pas encore de réglage : une liste retouchée depuis l'écran
 * « Formulaire de la fiche » n'est jamais réécrasée.
 */
async function seedChampsBase() {
  const repo = ds.getRepository(ChampBaseConfig);
  const existant = await repo.findOne({
    where: { cle: CLE_CHAMP_ORGANISATION },
  });
  if (existant) return;
  await repo.save(
    repo.create({
      cle: CLE_CHAMP_ORGANISATION,
      libelle: null,
      libelleEn: null,
      aide: null,
      obligatoire: null,
      masque: false,
      options: ORGANISATIONS_CONTRACTUELLES,
      modifieParId: null,
    }),
  );
  console.log(
    `✓  liste des organisations contractuelles posée (${ORGANISATIONS_CONTRACTUELLES.length} valeurs)`,
  );
}

/**
 * Corrections de DONNÉES que le schéma automatique ne fait pas. Le serveur de
 * développement et de test fonctionne en `synchronize` : les tables et colonnes
 * se mettent à jour au démarrage de l'API, mais les fichiers de migration ne
 * sont pas exécutés (voir SUIVI-DEV.md, T5). Les reprises de données qu'ils
 * portent sont donc rejouées ici, à chaque mise à niveau du catalogue, et
 * doivent rester **idempotentes** :
 *
 *  - ChaineValidation : une fiche déjà validée avant la chaîne de validation
 *    reçoit l'état VALIDEE (la colonne vient d'être ajoutée à BROUILLON) ;
 *  - PrefixeCodeAsc : l'identifiant national `ASCP-2026-000123` devient
 *    `ASC-2026-000123` (ASCp est une catégorie d'agent, pas le registre).
 *
 * Sans effet tant que la table des fiches ou ses colonnes n'existent pas (base
 * neuve, API jamais démarrée).
 */
async function reprendreDonnees() {
  const [{ pret }] = await ds.query<{ pret: boolean }[]>(
    `SELECT count(*) = 2 AS pret FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'ascp'
        AND column_name IN ('statutValidation', 'codeAscp')`,
  );
  if (!pret) return;

  const [, validees] = await ds.query<[unknown, number]>(
    `UPDATE "ascp" SET "statutValidation" = 'VALIDEE'
      WHERE "valide" = true AND "statutValidation" = 'BROUILLON'`,
  );
  const [, codes] = await ds.query<[unknown, number]>(
    `UPDATE "ascp" SET "codeAscp" = 'ASC-' || substr("codeAscp", 6)
      WHERE "codeAscp" LIKE 'ASCP-%'`,
  );
  if (validees)
    console.log(`✓  ${validees} fiche(s) déjà validée(s) passée(s) à VALIDEE`);
  if (codes)
    console.log(
      `✓  ${codes} identifiant(s) national(aux) passé(s) au préfixe ASC`,
    );
}

async function ensureDbPrerequisites() {
  await ds.query('CREATE EXTENSION IF NOT EXISTS postgis');
  await ds.query(
    'CREATE SEQUENCE IF NOT EXISTS ascp_code_seq START 1 INCREMENT 1',
  );
}

async function seed() {
  await ds.initialize();
  await ensureDbPrerequisites();

  const permissions = await seedPermissions();
  const roles = await seedRoles();
  await seedRolePermissions(roles, permissions);
  await seedMenu(permissions);
  // `--sans-comptes` : mise à niveau du catalogue (rôles, permissions, menu,
  // référentiels de saisie) sans créer de compte. C'est ce que rejoue chaque
  // déploiement : les comptes de démonstration, aux mots de passe publics dans
  // ce dépôt, ne doivent jamais apparaître sur un serveur de façon implicite.
  if (!process.argv.includes('--sans-comptes')) await seedUsers(roles);
  await seedModulesFormation();
  await seedRessources();
  await seedChampsBase();
  await reprendreDonnees();

  await ds.destroy();
  console.log('\n✅ Seed terminé');
}

seed().catch((e) => {
  console.error(e);
  process.exit(1);
});
