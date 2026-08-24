import { User } from '../users/entities/user.entity';
import { Role } from '../acces/entities/role.entity';
import { Permission } from '../acces/entities/permission.entity';
import { RolePermission } from '../acces/entities/role-permission.entity';
import { UserRoleAssignment } from '../acces/entities/user-role-assignment.entity';
import { Menu } from '../acces/entities/menu.entity';
import { Ascp } from '../ascp/entities/ascp.entity';

export type SinkAudit = 'generique' | 'ascp';

/**
 * Whitelist explicite des entités auditées, et destination de leurs lignes
 * d'audit. Volontairement pas de "toutes les entités par défaut" : les
 * référentiels géographiques (Localite, StructureSanitaire...) changent peu
 * et ne sont pas dans le périmètre demandé — voir le commentaire équivalent
 * sur AscpAuditLog. Ajouter une entité ici suffit à l'auditer.
 */
export const ENTITES_AUDITEES: ReadonlyMap<Function, SinkAudit> = new Map<Function, SinkAudit>([
  [User, 'generique'],
  [Role, 'generique'],
  [Permission, 'generique'],
  [RolePermission, 'generique'],
  [UserRoleAssignment, 'generique'],
  [Menu, 'generique'],
  [Ascp, 'ascp'],
]);
