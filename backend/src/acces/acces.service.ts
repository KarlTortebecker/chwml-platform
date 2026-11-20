import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import { I18nService, I18nContext } from 'nestjs-i18n';
import { MoreThan, IsNull, Repository, DataSource } from 'typeorm';

import { Role, RoleCode, TypePerimetre } from './entities/role.entity';
import { Localite, TypeLocalite } from '../geographie/entities/localite.entity';
import { Permission } from './entities/permission.entity';
import { RolePermission } from './entities/role-permission.entity';
import { Menu } from './entities/menu.entity';
import { UserRoleAssignment } from './entities/user-role-assignment.entity';
import { AssignerRoleDto } from './dto/assigner-role.dto';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { PermissionCode } from './constants/permissions.constants';

/**
 * Rôles bornés à un territoire : sans périmètre, une affectation vaut périmètre NATIONAL (voir PerimetreService),
 * ce qui donnerait à un compte de district ou d'aire l'accès à toutes les fiches du pays. L'API l'interdit donc.
 * Type de localité attendu pour chaque type de périmètre ; FOSA se rattache à une structure, non contrôlée ici.
 */
const LOCALITE_ATTENDUE: Partial<Record<TypePerimetre, TypeLocalite | null>> = {
  [TypePerimetre.REGION]: TypeLocalite.REGION,
  [TypePerimetre.DISTRICT]: TypeLocalite.DISTRICT,
  [TypePerimetre.AIRE_SANTE]: TypeLocalite.AIRE_DE_SANTE,
  [TypePerimetre.FOSA]: null,
};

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
    @InjectRepository(Localite)
    private readonly localiteRepo: Repository<Localite>,
    private readonly i18n: I18nService,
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
    const lang = I18nContext.current()?.lang;
    const doublon = await this.roleRepo.findOne({ where: { code: dto.code } });
    if (doublon)
      throw new ConflictException(
        this.i18n.t('acces.roleCodeAlreadyExists', {
          lang,
          args: { code: dto.code },
        }),
      );
    const role = this.roleRepo.create(dto);
    return this.roleRepo.save(role);
  }

  async modifierRole(id: string, dto: UpdateRoleDto): Promise<Role> {
    const lang = I18nContext.current()?.lang;
    const role = await this.roleRepo.findOne({ where: { id } });
    if (!role)
      throw new NotFoundException(this.i18n.t('acces.roleNotFound', { lang }));
    Object.assign(role, dto);
    return this.roleRepo.save(role);
  }

  async supprimerRole(id: string): Promise<void> {
    const lang = I18nContext.current()?.lang;
    const role = await this.roleRepo.findOne({ where: { id } });
    if (!role)
      throw new NotFoundException(this.i18n.t('acces.roleNotFound', { lang }));
    const affectationsActives = await this.assignmentRepo.count({
      where: [
        { roleId: id, dateFin: IsNull() },
        { roleId: id, dateFin: MoreThan(AUJOURDHUI()) },
      ],
    });
    if (affectationsActives > 0)
      throw new ConflictException(
        this.i18n.t('acces.roleStillAssigned', { lang }),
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
    const lang = I18nContext.current()?.lang;
    const role = await this.roleRepo.findOne({
      where: { id: roleId },
      relations: { rolePermissions: { permission: true } },
    });
    if (!role)
      throw new NotFoundException(this.i18n.t('acces.roleNotFound', { lang }));
    return role.rolePermissions ?? [];
  }

  async assignerPermission(
    roleId: string,
    permissionId: string,
  ): Promise<RolePermission> {
    const lang = I18nContext.current()?.lang;
    const [role, permission] = await Promise.all([
      this.roleRepo.findOne({ where: { id: roleId } }),
      this.permissionRepo.findOne({ where: { id: permissionId } }),
    ]);
    if (!role)
      throw new NotFoundException(this.i18n.t('acces.roleNotFound', { lang }));
    if (!permission)
      throw new NotFoundException(
        this.i18n.t('acces.permissionNotFound', { lang }),
      );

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
    const lang = I18nContext.current()?.lang;
    const rp = await this.rolePermissionRepo.findOne({
      where: { roleId, permissionId },
    });
    if (!rp)
      throw new NotFoundException(
        this.i18n.t('acces.rolePermissionNotFound', { lang }),
      );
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
    const lang = I18nContext.current()?.lang;
    const role = await this.roleRepo.findOne({ where: { id: dto.roleId } });
    if (!role)
      throw new NotFoundException(this.i18n.t('acces.roleNotFound', { lang }));

    if (role.typePerimetre in LOCALITE_ATTENDUE) {
      if (!dto.perimetreLocaliteId)
        throw new BadRequestException(
          this.i18n.t('acces.perimetreRequis', { lang }),
        );
      const attendue = LOCALITE_ATTENDUE[role.typePerimetre];
      const localite = await this.localiteRepo.findOne({
        where: { id: dto.perimetreLocaliteId },
        select: { id: true, type: true },
      });
      if (!localite || (attendue && localite.type !== attendue))
        throw new BadRequestException(
          this.i18n.t('acces.perimetreIncoherent', {
            lang,
            args: { perimetre: role.typePerimetre },
          }),
        );
    }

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
        this.i18n.t('acces.roleAlreadyAssigned', { lang }),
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
    const lang = I18nContext.current()?.lang;
    const assignment = await this.assignmentRepo.findOne({
      where: { id: assignmentId },
    });
    if (!assignment)
      throw new NotFoundException(
        this.i18n.t('acces.assignmentNotFound', { lang }),
      );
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
