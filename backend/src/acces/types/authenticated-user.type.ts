import { User } from '../../users/entities/user.entity';
import { RoleCode } from '../entities/role.entity';
import { PermissionCode } from '../constants/permissions.constants';

/**
 * Forme de `request.user` après JwtStrategy.validate() : l'utilisateur de
 * base enrichi des rôles et permissions résolus depuis
 * UserRoleAssignment → Role → RolePermission → Permission, à chaque
 * requête (pas figés dans le JWT, pour qu'une révocation de rôle soit
 * effective immédiatement plutôt qu'à l'expiration du token de 8h).
 */
export type AuthenticatedUser = User & {
  roleCodes: RoleCode[];
  permissionCodes: PermissionCode[];
};
