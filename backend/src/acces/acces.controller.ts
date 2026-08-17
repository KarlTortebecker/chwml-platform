import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from './guards/permissions.guard';
import { RequirePermissions } from './decorators/require-permissions.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PERMISSIONS } from './constants/permissions.constants';
import { AccesService } from './acces.service';
import { AssignerRoleDto } from './dto/assigner-role.dto';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { AssignPermissionToRoleDto } from './dto/assign-permission-to-role.dto';
import type { AuthenticatedUser } from './types/authenticated-user.type';

@ApiTags('acces')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('acces')
export class AccesController {
  constructor(private readonly accesService: AccesService) {}

  @Get('roles')
  @RequirePermissions(PERMISSIONS.ACCES_ROLE_ASSIGN)
  listerRoles() {
    return this.accesService.listerRoles();
  }

  @Post('roles')
  @RequirePermissions(PERMISSIONS.ACCES_ROLE_ASSIGN)
  creerRole(@Body() dto: CreateRoleDto) {
    return this.accesService.creerRole(dto);
  }

  @Patch('roles/:id')
  @RequirePermissions(PERMISSIONS.ACCES_ROLE_ASSIGN)
  modifierRole(@Param('id') id: string, @Body() dto: UpdateRoleDto) {
    return this.accesService.modifierRole(id, dto);
  }

  @Delete('roles/:id')
  @RequirePermissions(PERMISSIONS.ACCES_ROLE_ASSIGN)
  supprimerRole(@Param('id') id: string) {
    return this.accesService.supprimerRole(id);
  }

  @Get('roles/:id/permissions')
  @RequirePermissions(PERMISSIONS.ACCES_ROLE_ASSIGN)
  getPermissionsRole(@Param('id') id: string) {
    return this.accesService.getPermissionsRole(id);
  }

  @Post('roles/:id/permissions')
  @RequirePermissions(PERMISSIONS.ACCES_ROLE_ASSIGN)
  assignerPermission(
    @Param('id') roleId: string,
    @Body() dto: AssignPermissionToRoleDto,
  ) {
    return this.accesService.assignerPermission(roleId, dto.permissionId);
  }

  @Delete('roles/:id/permissions/:permId')
  @RequirePermissions(PERMISSIONS.ACCES_ROLE_ASSIGN)
  revoquerPermission(
    @Param('id') roleId: string,
    @Param('permId') permissionId: string,
  ) {
    return this.accesService.revoquerPermission(roleId, permissionId);
  }

  @Get('permissions')
  @RequirePermissions(PERMISSIONS.ACCES_ROLE_ASSIGN)
  listerPermissions() {
    return this.accesService.listerPermissions();
  }

  @Post('affectations')
  @RequirePermissions(PERMISSIONS.ACCES_ROLE_ASSIGN)
  assignerRole(@Body() dto: AssignerRoleDto) {
    return this.accesService.assignerRole(dto);
  }

  @Delete('affectations/:id')
  @RequirePermissions(PERMISSIONS.ACCES_ROLE_ASSIGN)
  revokerRole(@Param('id') id: string) {
    return this.accesService.revokerRole(id);
  }

  // Aucune permission requise : chaque utilisateur authentifié peut lire
  // son propre menu, filtré par ses permissions effectives.
  @Get('menu')
  getMenu(@CurrentUser() user: AuthenticatedUser) {
    return this.accesService.getMenuForUser(user.id);
  }
}
