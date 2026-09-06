import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import { MoreThan, IsNull, Repository, DataSource } from 'typeorm';

import { Role, RoleCode } from './entities/role.entity';
import { Permission } from './entities/permission.entity';
import { RolePermission } from './entities/role-permission.entity';
import { Menu } from './entities/menu.entity';
import { UserRoleAssignment } from './entities/user-role-assignment.entity';
import { AssignerRoleDto } from './dto/assigner-role.dto';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { PermissionCode } from './constants/permissions.constants';

/**
 * `UserRoleAssignment.dateFin` est la date d'**effet de la fin**, exclusive :
 * une affectation est active tant que `dateFin` est nulle ou strictement
 * postérieure à aujourd'hui. Une révocation la pose à la date du jour et coupe
 * donc l'accès sur-le-champ.
 */
const AUJOURDHUI = (): string => new Date().toISOString().slice(0, 10);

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
    @InjectRepository(RolePermission)
    private readonly rolePermissionRepo: Repository<RolePermission>,
    @InjectRepository(Menu) private readonly menuRepo: Repository<Menu>,
    @InjectRepository(UserRoleAssignment)
    private readonly assignmentRepo: Repository<UserRoleAssignment>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async listerRoles(): Promise<Role[]> {
    return this.roleRepo.find({ order: { libelle: 'ASC' } });
  }

  async listerPermissions(): Promise<Permission[]> {
    return this.permissionRepo.find({
      order: { ressource: 'ASC', action: 'ASC' },
    });
  }

  async creerRole(dto: CreateRoleDto): Promise<Role> {
    const doublon = await this.roleRepo.findOne({ where: { code: dto.code } });
    if (doublon)
      throw new ConflictException(
        `Un rôle avec le code "${dto.code}" existe déjà`,
      );
    const role = this.roleRepo.create(dto);
    return this.roleRepo.save(role);
  }

  async modifierRole(id: string, dto: UpdateRoleDto): Promise<Role> {
    const role = await this.roleRepo.findOne({ where: { id } });
    if (!role) throw new NotFoundException('Rôle introuvable');
    Object.assign(role, dto);
    return this.roleRepo.save(role);
  }

  async supprimerRole(id: string): Promise<void> {
    const role = await this.roleRepo.findOne({ where: { id } });
    if (!role) throw new NotFoundException('Rôle introuvable');
    const affectationsActives = await this.assignmentRepo.count({
      where: [
        { roleId: id, dateFin: IsNull() },
        { roleId: id, dateFin: MoreThan(AUJOURDHUI()) },
      ],
    });
    if (affectationsActives > 0)
      throw new ConflictException(
        'Ce rôle est encore affecté à des utilisateurs actifs et ne peut pas être supprimé',
      );

    // Les affectations expirées et les permissions du rôle référencent encore
    // sa clé : sans ce nettoyage, la suppression échouait en violation de clé
    // étrangère (erreur 500) alors que le contrôle métier venait de passer.
    // Elles sont retirées via `remove()` et non par un DELETE en masse, pour
    // que le subscriber d'audit journalise leur disparition — la traçabilité
    // de qui portait ce rôle survit donc au rôle lui-même.
    await this.dataSource.transaction(async (manager) => {
      const affectationsExpirees = await manager.find(UserRoleAssignment, {
        where: { roleId: id },
      });
      if (affectationsExpirees.length)
        await manager.remove(affectationsExpirees);

      const permissions = await manager.find(RolePermission, {
        where: { roleId: id },
      });
      if (permissions.length) await manager.remove(permissions);

      await manager.remove(role);
    });
  }

  async getPermissionsRole(roleId: string): Promise<RolePermission[]> {
    const role = await this.roleRepo.findOne({
      where: { id: roleId },
      relations: { rolePermissions: { permission: true } },
    });
    if (!role) throw new NotFoundException('Rôle introuvable');
    return role.rolePermissions ?? [];
  }

  async assignerPermission(
    roleId: string,
    permissionId: string,
  ): Promise<RolePermission> {
    const [role, permission] = await Promise.all([
      this.roleRepo.findOne({ where: { id: roleId } }),
      this.permissionRepo.findOne({ where: { id: permissionId } }),
    ]);
    if (!role) throw new NotFoundException('Rôle introuvable');
    if (!permission) throw new NotFoundException('Permission introuvable');

    const existante = await this.rolePermissionRepo.findOne({
      where: { roleId, permissionId },
    });
    if (existante) return existante;

    const rp = this.rolePermissionRepo.create({ roleId, permissionId });
    return this.rolePermissionRepo.save(rp);
  }

  async revoquerPermission(
    roleId: string,
    permissionId: string,
  ): Promise<void> {
    const rp = await this.rolePermissionRepo.findOne({
      where: { roleId, permissionId },
    });
    if (!rp)
      throw new NotFoundException('Association rôle-permission introuvable');
    await this.rolePermissionRepo.remove(rp);
  }

  /**
   * Rôles et permissions effectifs d'un utilisateur, à l'instant présent —
   * appelé à chaque requête par JwtStrategy (voir types/authenticated-user.type.ts).
   * Les affectations passées (dateFin dépassée) sont ignorées.
   */
  async getPermissionsForUser(
    userId: string,
  ): Promise<{ roleCodes: RoleCode[]; permissionCodes: PermissionCode[] }> {
    const assignments = await this.assignmentRepo.find({
      where: [
        { userId, dateFin: IsNull() },
        { userId, dateFin: MoreThan(AUJOURDHUI()) },
      ],
      relations: { role: { rolePermissions: { permission: true } } },
    });

    const roleCodes = new Set<RoleCode>();
    const permissionCodes = new Set<PermissionCode>();
    for (const assignment of assignments) {
      roleCodes.add(assignment.role.code as RoleCode);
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
    // `dateFin` est la date d'effet de la fin, exclusive : la poser à
    // aujourd'hui coupe l'accès immédiatement. Avec une comparaison
    // « >= aujourd'hui », une révocation ne prenait effet qu'au lendemain —
    // un compte dont on retirait le rôle d'administrateur le conservait
    // jusqu'à minuit.
    assignment.dateFin = AUJOURDHUI();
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
