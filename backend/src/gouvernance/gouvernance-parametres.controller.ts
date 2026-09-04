import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../acces/guards/permissions.guard';
import { RequirePermissions } from '../acces/decorators/require-permissions.decorator';
import { PERMISSIONS } from '../acces/constants/permissions.constants';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../acces/types/authenticated-user.type';
import { GouvernanceParametresService } from './gouvernance-parametres.service';
import { DefinirParametreDto } from './dto/definir-parametre.dto';
import { EntiteCible } from './entities/demande-modification.entity';

/**
 * Administration du régime de gouvernance des attributs (§10 — Workflow).
 * Protégé par ROLE_MANAGE, comme l'administration des rôles : décider qu'un
 * attribut se modifie sans approbation est un acte de même nature que
 * distribuer une permission.
 */
@ApiTags('gouvernance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('gouvernance/parametres')
export class GouvernanceParametresController {
  constructor(private readonly service: GouvernanceParametresService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.ROLE_MANAGE)
  @ApiOperation({
    summary:
      'Régime de gouvernance par attribut, verrous en dur et régime par défaut',
  })
  lister() {
    return this.service.lister();
  }

  @Put()
  @RequirePermissions(PERMISSIONS.ROLE_MANAGE)
  @ApiOperation({
    summary: 'Définir le régime d’un attribut (création ou mise à jour)',
  })
  definir(
    @Body() dto: DefinirParametreDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.definir(
      dto.entiteType,
      dto.attribut,
      dto.mode,
      user.id,
      dto.justification,
    );
  }

  @Delete(':entiteType/:attribut')
  @RequirePermissions(PERMISSIONS.ROLE_MANAGE)
  @ApiOperation({
    summary: 'Retirer un paramétrage — l’attribut revient au régime par défaut',
  })
  async supprimer(
    @Param('entiteType') entiteType: EntiteCible,
    @Param('attribut') attribut: string,
  ) {
    await this.service.supprimer(entiteType, attribut);
    return { supprime: true };
  }
}
