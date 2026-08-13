import {
  Controller,
  Get,
  Post,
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
