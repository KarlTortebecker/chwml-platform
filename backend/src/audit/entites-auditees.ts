import { EntityManager } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { Role } from '../acces/entities/role.entity';
import { Permission } from '../acces/entities/permission.entity';
import { RolePermission } from '../acces/entities/role-permission.entity';
import { UserRoleAssignment } from '../acces/entities/user-role-assignment.entity';
import { Menu } from '../acces/entities/menu.entity';
import { Ascp } from '../ascp/entities/ascp.entity';
import { CategorieAscp } from '../ascp/entities/categorie-ascp.entity';
import { ParcoursFormation } from '../ascp/entities/parcours-formation.entity';
import { ValidationModule } from '../ascp/entities/validation-module.entity';
import { Activite } from '../ascp/entities/activite.entity';
import { Supervision } from '../ascp/entities/supervision.entity';
import { Contrat } from '../ascp/entities/contrat.entity';
import { DifficulteRencontree } from '../ascp/entities/difficulte-rencontree.entity';
import { ZoneIntervention } from '../ascp/entities/zone-intervention.entity';
import { Affectation } from '../ascp/entities/affectation.entity';
import { DotationRessource } from '../ascp/entities/dotation-ressource.entity';
import { BesoinRenforcement } from '../ascp/entities/besoin-renforcement.entity';

import { Localite } from '../geographie/entities/localite.entity';
import { StructureSanitaire } from '../geographie/entities/structure-sanitaire.entity';
import { ModuleFormation } from '../referentiels/entities/module-formation.entity';
import { Ressource } from '../referentiels/entities/ressource.entity';
import { ChampFormulaire } from '../formulaire/entities/champ-formulaire.entity';
import { ChampBaseConfig } from '../formulaire/entities/champ-base-config.entity';
import { ParametreGouvernance } from '../gouvernance/entities/parametre-gouvernance.entity';
import { AccordPartage } from '../gouvernance/entities/accord-partage.entity';

export type SinkAudit = 'generique' | 'ascp';

/**
 * Classe d'entité TypeORM, telle qu'exposée par `metadata.target`. Typée
 * explicitement plutôt qu'en `Function` : la clé de la table ci-dessous est
 * toujours un constructeur d'entité, jamais une fonction quelconque.
 */
export type ClasseEntite = new (...args: any[]) => object;

/**
 * Résout l'ASCp porteur de la ligne d'audit à partir de l'entité mutée.
 * `manager` permet de remonter une relation quand l'ascpId n'est pas porté
 * directement par la ligne (cas de ValidationModule, rattachée à
 * ParcoursFormation). Retourne null si l'ASCp ne peut pas être déterminé :
 * la ligne d'audit est alors ignorée plutôt que de violer la FK.
 */
export type ExtracteurAscpId = (
  entity: Record<string, any>,
  manager: EntityManager,
) => Promise<string | null> | string | null;

export interface EntiteAuditee {
  sink: SinkAudit;
  /** Requis pour le sink 'ascp' — ignoré pour le sink générique. */
  ascpId?: ExtracteurAscpId;
}

const parAscpId: ExtracteurAscpId = (entity) =>
  (entity.ascpId as string | undefined) ?? null;

/**
 * Whitelist explicite des entités auditées, destination de leurs lignes
 * d'audit, et moyen d'en déduire l'ASCp concerné.
 *
 * Volontairement pas de « toutes les entités par défaut ». Les référentiels,
 * l'outil de collecte et le régime de gouvernance vont au journal générique.
 * Seules les écritures faites par `save`/`remove` passent par l'abonné : la
 * synchronisation MFL a son propre journal. Tout ce qui compose la fiche ASCp
 * y figure aussi : le §10
 * exige « conserver l'historique complet des modifications d'un profil ASC »,
 * or un changement de contrat, de catégorie, d'activité ou de module validé
 * ne touche pas la table `ascp` et ne laissait donc aucune trace tant que
 * seule l'entité racine était auditée. Toutes ces lignes atterrissent dans
 * `ascp_audit_log` (colonne `entiteSource` pour les distinguer), de sorte que
 * GET /ascp/:id/historique restitue une chronologie unique.
 */
export const ENTITES_AUDITEES: ReadonlyMap<ClasseEntite, EntiteAuditee> =
  new Map<ClasseEntite, EntiteAuditee>([
    [User, { sink: 'generique' }],
    [Role, { sink: 'generique' }],
    [Permission, { sink: 'generique' }],
    [RolePermission, { sink: 'generique' }],
    [UserRoleAssignment, { sink: 'generique' }],
    [Menu, { sink: 'generique' }],

    [Localite, { sink: 'generique' }],
    [StructureSanitaire, { sink: 'generique' }],
    [ModuleFormation, { sink: 'generique' }],
    [Ressource, { sink: 'generique' }],
    [ChampFormulaire, { sink: 'generique' }],
    [ChampBaseConfig, { sink: 'generique' }],
    [ParametreGouvernance, { sink: 'generique' }],
    [AccordPartage, { sink: 'generique' }],

    [Ascp, { sink: 'ascp', ascpId: (entity) => (entity.id as string) ?? null }],
    [CategorieAscp, { sink: 'ascp', ascpId: parAscpId }],
    [ParcoursFormation, { sink: 'ascp', ascpId: parAscpId }],
    [
      ValidationModule,
      {
        sink: 'ascp',
        // Seule entité de l'agrégat sans ascpId propre : on remonte au parcours
        // de formation via le manager de la transaction en cours, pour rester
        // cohérent avec l'écriture qui l'a déclenchée (rollback compris).
        ascpId: async (entity, manager) => {
          const parcoursId = entity.parcoursFormationId as string | undefined;
          if (!parcoursId) return null;
          const parcours = await manager.findOne(ParcoursFormation, {
            where: { id: parcoursId },
            select: { ascpId: true },
          });
          return parcours?.ascpId ?? null;
        },
      },
    ],
    [Activite, { sink: 'ascp', ascpId: parAscpId }],
    [Supervision, { sink: 'ascp', ascpId: parAscpId }],
    [Contrat, { sink: 'ascp', ascpId: parAscpId }],
    [DifficulteRencontree, { sink: 'ascp', ascpId: parAscpId }],
    [ZoneIntervention, { sink: 'ascp', ascpId: parAscpId }],
    [Affectation, { sink: 'ascp', ascpId: parAscpId }],
    [DotationRessource, { sink: 'ascp', ascpId: parAscpId }],
    [BesoinRenforcement, { sink: 'ascp', ascpId: parAscpId }],
  ]);
