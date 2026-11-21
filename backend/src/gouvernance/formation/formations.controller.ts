import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../acces/guards/permissions.guard';
import { RequirePermissions } from '../../acces/decorators/require-permissions.decorator';
import { PERMISSIONS } from '../../acces/constants/permissions.constants';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../acces/types/authenticated-user.type';
import { FormationsService } from './formations.service';
import { CreateFormationDto } from './formation.dto';

/** Journal de formation des nouveaux utilisateurs (POS-07), en ajout seul. */
@ApiTags('gouvernance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('gouvernance/formations')
export class FormationsController {
  constructor(private readonly service: FormationsService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.FORMATION_READ)
  @ApiOperation({
    summary: 'Journal de formation (filtrable par adresse e-mail)',
  })
  lister(@Query('email') email?: string) {
    return this.service.lister(email);
  }

  @Get('verifier')
  @RequirePermissions(PERMISSIONS.FORMATION_READ)
  @ApiOperation({
    summary:
      'Une formation validée (ou une dérogation) est-elle enregistrée pour cette adresse ?',
  })
  async verifier(@Query('email') email: string) {
    return { formee: email ? await this.service.estFormee(email) : false };
  }

  @Post()
  @RequirePermissions(PERMISSIONS.FORMATION_MANAGE)
  @ApiOperation({ summary: 'Enregistrer une formation au journal' })
  creer(
    @Body() dto: CreateFormationDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.creer(dto, user.id);
  }
}
