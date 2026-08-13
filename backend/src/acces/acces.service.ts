import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThanOrEqual, IsNull, Repository } from 'typeorm';
import { Role, RoleCode } from './entities/role.entity';
import { Permission } from './entities/permission.entity';
import { Menu } from './entities/menu.entity';
import { UserRoleAssignment } from './entities/user-role-assignment.entity';
import { AssignerRoleDto } from './dto/assigner-role.dto';
import { PermissionCode } from './constants/permissions.constants';

export interface MenuNode {
  code: string;
  libelle: string;
  icone: string | null;
  route: string | null;
  enfants: MenuNode[];
}

@Injectable()
export class AccesService {
  constructor(
    @InjectRepository(Role) private readonly roleRepo: Repository<Role>,
    @InjectRepository(Permission)
    private readonly permissionRepo: Repository<Permission>,
    @InjectRepository(Menu) private readonly menuRepo: Repository<Menu>,
    @InjectRepository(UserRoleAssignment)
    private readonly assignmentRepo: Repository<UserRoleAssignment>,
  ) {}

  async listerRoles(): Promise<Role[]> {
    return this.roleRepo.find({ order: { libelle: 'ASC' } });
  }

  async listerPermissions(): Promise<Permission[]> {
    return this.permissionRepo.find({
      order: { ressource: 'ASC', action: 'ASC' },
    });
  }

  /**
   * Rôles et permissions effectifs d'un utilisateur, à l'instant présent —
   * appelé à chaque requête par JwtStrategy (voir types/authenticated-user.type.ts).
   * Les affectations passées (dateFin dépassée) sont ignorées.
   */
  async getPermissionsForUser(
    userId: string,
  ): Promise<{ roleCodes: RoleCode[]; permissionCodes: PermissionCode[] }> {
    const today = new Date().toISOString().slice(0, 10);
    const assignments = await this.assignmentRepo.find({
      where: [
        { userId, dateFin: IsNull() },
        { userId, dateFin: MoreThanOrEqual(today) },
      ],
      relations: { role: { rolePermissions: { permission: true } } },
    });

    const roleCodes = new Set<RoleCode>();
    const permissionCodes = new Set<PermissionCode>();
    for (const assignment of assignments) {
      roleCodes.add(assignment.role.code);
      for (const rp of assignment.role.rolePermissions ?? []) {
        permissionCodes.add(rp.permission.code as PermissionCode);
      }
    }

    return { roleCodes: [...roleCodes], permissionCodes: [...permissionCodes] };
  }

  async assignerRole(dto: AssignerRoleDto): Promise<UserRoleAssignment> {
    const role = await this.roleRepo.findOne({ where: { id: dto.roleId } });
    if (!role) throw new NotFoundException('Rôle introuvable');

    const doublon = await this.assignmentRepo.findOne({
      where: {
        userId: dto.userId,
        roleId: dto.roleId,
        perimetreLocaliteId: dto.perimetreLocaliteId ?? IsNull(),
        dateFin: IsNull(),
      },
    });
    if (doublon)
      throw new ConflictException(
        'Ce rôle est déjà affecté à cet utilisateur sur ce périmètre',
      );

    const assignment = this.assignmentRepo.create({
      userId: dto.userId,
      roleId: dto.roleId,
      perimetreLocaliteId: dto.perimetreLocaliteId ?? null,
      accordPartageId: dto.accordPartageId ?? null,
    });
    return this.assignmentRepo.save(assignment);
  }

  /** Révocation douce : ferme l'affectation à la date du jour plutôt que de la supprimer, pour conserver l'historique. */
  async revokerRole(assignmentId: string): Promise<void> {
    const assignment = await this.assignmentRepo.findOne({
      where: { id: assignmentId },
    });
    if (!assignment)
      throw new NotFoundException('Affectation de rôle introuvable');
    assignment.dateFin = new Date().toISOString().slice(0, 10);
    await this.assignmentRepo.save(assignment);
  }

  async getMenuForUser(userId: string): Promise<MenuNode[]> {
    const { permissionCodes } = await this.getPermissionsForUser(userId);
    const granted = new Set(permissionCodes);

    const items = await this.menuRepo.find({
      relations: { permissionRequise: true },
      order: { ordre: 'ASC' },
    });

    const visibles = items.filter(
      (item) =>
        !item.permissionRequise ||
        granted.has(item.permissionRequise.code as PermissionCode),
    );

    const parId = new Map<string | null, Menu[]>();
    for (const item of visibles) {
      const key = item.parentId;
      parId.set(key, [...(parId.get(key) ?? []), item]);
    }

    const construire = (parentId: string | null): MenuNode[] =>
      (parId.get(parentId) ?? []).map((item) => ({
        code: item.code,
        libelle: item.libelle,
        icone: item.icone,
        route: item.route,
        enfants: construire(item.id),
      }));

    return construire(null);
  }
}
