import { SetMetadata } from '@nestjs/common';
import { PermissionCode } from '../constants/permissions.constants';

export const PERMISSIONS_KEY = 'requiredPermissions';

/**
 * Remplace l'ancien @Roles(Role.X) : la route déclare l'action qu'elle
 * effectue (ex. ASCP_CREATE), pas les rôles autorisés à la faire — la
 * correspondance rôle→permission vit dans la matrice RBAC (table
 * role_permissions), pas dans le code des contrôleurs.
 */
export const RequirePermissions = (...permissions: PermissionCode[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);
