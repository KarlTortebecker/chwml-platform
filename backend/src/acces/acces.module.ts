import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Role } from './entities/role.entity';
import { Permission } from './entities/permission.entity';
import { RolePermission } from './entities/role-permission.entity';
import { Menu } from './entities/menu.entity';
import { UserRoleAssignment } from './entities/user-role-assignment.entity';
import { Localite } from '../geographie/entities/localite.entity';
import { AccesService } from './acces.service';
import { AccesController } from './acces.controller';

/**
 * RBAC complet (§6.1 du cahier des charges, §5 de la proposition
 * technique) : Role, Permission, RolePermission (matrice), Menu (navigation
 * dynamique), UserRoleAssignment (remplace User.roles). Exporte
 * AccesService pour AuthModule (résolution des permissions à la connexion
 * et à chaque requête, voir strategies/jwt.strategy.ts).
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Role,
      Permission,
      RolePermission,
      Menu,
      UserRoleAssignment,
      Localite,
    ]),
  ],
  providers: [AccesService],
  controllers: [AccesController],
  exports: [AccesService, TypeOrmModule],
})
export class AccesModule {}
