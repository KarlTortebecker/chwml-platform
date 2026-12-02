import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../acces/guards/permissions.guard';
import { RequirePermissions } from '../../acces/decorators/require-permissions.decorator';
import { PERMISSIONS } from '../../acces/constants/permissions.constants';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../acces/types/authenticated-user.type';
import { IncidentsService } from './incidents.service';
import {
  AccuserIncidentDto,
  CreateIncidentDto,
  ReclasserIncidentDto,
  ResoudreIncidentDto,
  TransmettreIncidentDto,
} from './incident.dto';

/** Journal des incidents du service d'assistance (POS-08). */
@ApiTags('gouvernance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('gouvernance/incidents')
export class IncidentsController {
  constructor(private readonly service: IncidentsService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.INCIDENT_READ)
  @ApiOperation({ summary: 'Journal des incidents, avec échéances et retards' })
  lister() {
    return this.service.lister();
  }

  @Get('canal')
  @RequirePermissions(PERMISSIONS.INCIDENT_READ)
  @ApiOperation({ summary: 'Canal désigné pour signaler un incident' })
  canal() {
    return this.service.canalAssistance();
  }

  @Get('maintenance')
  @RequirePermissions(PERMISSIONS.INCIDENT_READ)
  @ApiOperation({
    summary:
      'Tickets de la période, au format du rapport mensuel de maintenance (champ « tickets »)',
  })
  async maintenance(@Query('du') du: string, @Query('au') au: string) {
    // Les bornes sont des jours civils à l'heure du Cameroun (UTC+1), comme le rapport de maintenance.
    const jour = /^\d{4}-\d{2}-\d{2}$/;
    const debut = new Date(`${du}T00:00:00+01:00`);
    const fin = new Date(`${au}T00:00:00+01:00`);
    if (
      !jour.test(du ?? '') ||
      !jour.test(au ?? '') ||
      isNaN(debut.getTime()) ||
      isNaN(fin.getTime()) ||
      debut >= fin
    )
      throw new BadRequestException(
        'du et au (AAAA-MM-JJ) sont obligatoires, du < au',
      );
    return this.service.ticketsDeLaPeriode(debut, fin);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.INCIDENT_MANAGE)
  @ApiOperation({ summary: 'Enregistrer un incident signalé' })
  creer(
    @Body() dto: CreateIncidentDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.creer(dto, user.id);
  }

  @Patch(':id/accuser')
  @RequirePermissions(PERMISSIONS.INCIDENT_MANAGE)
  @ApiOperation({
    summary: 'Accuser réception et classer (critique / standard)',
  })
  accuser(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AccuserIncidentDto,
  ) {
    return this.service.accuser(id, dto);
  }

  @Patch(':id/reclasser')
  @RequirePermissions(PERMISSIONS.INCIDENT_MANAGE)
  @ApiOperation({ summary: 'Changer la gravité, avec un motif conservé' })
  reclasser(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReclasserIncidentDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.reclasser(id, dto, user.id);
  }

  @Patch(':id/transmettre')
  @RequirePermissions(PERMISSIONS.INCIDENT_MANAGE)
  @ApiOperation({ summary: 'Transmettre au fournisseur de la plateforme' })
  transmettre(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TransmettreIncidentDto,
  ) {
    return this.service.transmettre(id, dto);
  }

  @Patch(':id/resoudre')
  @RequirePermissions(PERMISSIONS.INCIDENT_MANAGE)
  @ApiOperation({ summary: 'Clore un incident avec sa résolution' })
  resoudre(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResoudreIncidentDto,
  ) {
    return this.service.resoudre(id, dto);
  }

  @Patch(':id/examiner')
  @RequirePermissions(PERMISSIONS.INCIDENT_MANAGE)
  @ApiOperation({
    summary: 'Marquer l’incident comme examiné à la réunion trimestrielle',
  })
  examiner(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.examiner(id);
  }
}
