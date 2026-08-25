import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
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
import { DemandesModificationService } from './demandes-modification.service';
import { CreateDemandeDto } from './dto/create-demande.dto';
import { UpdateDemandeDto } from './dto/update-demande.dto';
import { QueryDemandeDto } from './dto/query-demande.dto';
import {
  ApprouverDemandeDto,
  RefuserDemandeDto,
} from './dto/examen-demande.dto';

/**
 * Workflow de demande de modification (§10 — Workflow). Les demandes sont
 * créées soit directement ici (POST /), soit automatiquement par
 * PATCH /ascp/:id sur une fiche déjà validée (voir AscpService.update).
 */
@ApiTags('gouvernance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('gouvernance/demandes')
export class DemandesModificationController {
  constructor(private readonly service: DemandesModificationService) {}

  @Post()
  @RequirePermissions(PERMISSIONS.DEMANDE_CREATE)
  @ApiOperation({
    summary: 'Soumettre une demande de modification (un attribut)',
  })
  creer(@Body() dto: CreateDemandeDto, @CurrentUser() user: AuthenticatedUser) {
    return this.service.creer(dto, user.id);
  }

  @Get()
  @RequirePermissions(PERMISSIONS.DEMANDE_READ)
  @ApiOperation({
    summary:
      'Consulter et suivre les demandes soumises (filtrage et recherche)',
  })
  rechercher(@Query() query: QueryDemandeDto) {
    return this.service.rechercher(query);
  }

  // Déclarée avant GET /:id : sans cela « en-attente » serait capté comme un
  // paramètre d'itinéraire et échouerait à la validation d'UUID.
  @Get('en-attente/count')
  @RequirePermissions(PERMISSIONS.DEMANDE_READ)
  @ApiOperation({ summary: 'Nombre de demandes en attente d’examen (badge)' })
  compterEnAttente() {
    return this.service.compterEnAttente();
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.DEMANDE_READ)
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.DEMANDE_UPDATE)
  @ApiOperation({
    summary: 'Modifier sa propre demande tant qu’elle n’a pas été examinée',
  })
  modifier(
    @Param('id') id: string,
    @Body() dto: UpdateDemandeDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.modifier(id, dto, user.id);
  }

  @Patch(':id/approuver')
  @RequirePermissions(PERMISSIONS.DEMANDE_REVIEW)
  @ApiOperation({
    summary: 'Accepter une demande et appliquer la valeur à l’entité cible',
  })
  approuver(
    @Param('id') id: string,
    @Body() dto: ApprouverDemandeDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.approuver(id, user.id, dto.commentaire);
  }

  @Patch(':id/refuser')
  @RequirePermissions(PERMISSIONS.DEMANDE_REVIEW)
  @ApiOperation({
    summary: 'Refuser une demande, avec motif restitué au demandeur',
  })
  refuser(
    @Param('id') id: string,
    @Body() dto: RefuserDemandeDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.refuser(id, user.id, dto.commentaire);
  }
}
