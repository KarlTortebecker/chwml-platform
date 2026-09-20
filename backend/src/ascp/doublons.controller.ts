import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../acces/guards/permissions.guard';
import { RequirePermissions } from '../acces/decorators/require-permissions.decorator';
import { PERMISSIONS } from '../acces/constants/permissions.constants';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../acces/types/authenticated-user.type';
import { DoublonsService } from './doublons.service';
import { QueryDoublonDto } from './dto/query-doublon.dto';
import { DetecterDoublonsDto } from './dto/detecter-doublons.dto';
import { FusionnerDoublonDto } from './dto/fusionner-doublon.dto';
import { RejeterDoublonDto } from './dto/rejeter-doublon.dto';

/**
 * Dédoublonnage du registre (§10 — Gestion des ASC, obligatoire : « détecter,
 * proposer et traiter les doublons d'ASC »).
 *
 * La détection et la fusion sont séparées en deux permissions : lancer un
 * balayage ou consulter la file relève de la qualité de données, fusionner
 * deux fiches modifie durablement le registre.
 */
@ApiTags('doublons')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('ascp/doublons')
export class DoublonsController {
  constructor(private readonly service: DoublonsService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.DOUBLON_READ)
  @ApiOperation({ summary: 'File des doublons candidats' })
  rechercher(@Query() query: QueryDoublonDto) {
    return this.service.rechercher(query);
  }

  @Post('detecter')
  @RequirePermissions(PERMISSIONS.DOUBLON_READ)
  @ApiOperation({
    summary: 'Balayer la liste des ASCp et alimenter la file des candidats',
  })
  detecter(@Body() dto: DetecterDoublonsDto) {
    return this.service.detecter(dto);
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.DOUBLON_READ)
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Patch(':id/rejeter')
  @RequirePermissions(PERMISSIONS.DOUBLON_MERGE)
  @ApiOperation({ summary: 'Écarter une paire : deux personnes différentes' })
  rejeter(
    @Param('id') id: string,
    @Body() dto: RejeterDoublonDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.rejeter(id, user.id, dto.commentaire);
  }

  @Patch(':id/fusionner')
  @RequirePermissions(PERMISSIONS.DOUBLON_MERGE)
  @ApiOperation({
    summary: 'Fusionner la paire en conservant la fiche désignée',
  })
  fusionner(
    @Param('id') id: string,
    @Body() dto: FusionnerDoublonDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.fusionner(id, dto, user.id);
  }
}
