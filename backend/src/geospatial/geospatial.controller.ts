import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../acces/guards/permissions.guard';
import { RequirePermissions } from '../acces/decorators/require-permissions.decorator';
import { PERMISSIONS } from '../acces/constants/permissions.constants';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../acces/types/authenticated-user.type';
import { NIVEAUX, Niveau } from './couverture';
import { GeospatialService } from './geospatial.service';

/**
 * Module géospatial (intégration du SIG-ASC du Dr Wasnyo, réunion DOSTS du
 * 09/10/2026) : réservé aux utilisateurs connectés, mêmes droits que les
 * tableaux de bord — de l'agrégat, jamais une fiche nominative.
 */
@ApiTags('geospatial')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermissions(PERMISSIONS.ASCP_STATS_READ)
@Controller('geospatial')
export class GeospatialController {
  constructor(private readonly service: GeospatialService) {}

  @Get('couverture')
  @ApiOperation({
    summary:
      'Couche GeoJSON d’un niveau (regions, departements, arrondissements, districts_sante, aires_sante) avec les effectifs du registre',
  })
  couverture(
    @Query('niveau') niveau: string,
    @CurrentUser() utilisateur: AuthenticatedUser,
  ) {
    if (!(NIVEAUX as readonly string[]).includes(niveau))
      throw new BadRequestException(`Niveau attendu : ${NIVEAUX.join(', ')}`);
    return this.service.couverture(niveau as Niveau, utilisateur);
  }

  @Get('ciblage/:fichier')
  @ApiOperation({
    summary: 'Données AccessMod du module « Ciblage » (JSON ou raster PNG)',
  })
  async ciblage(@Param('fichier') fichier: string, @Res() res: Response) {
    const contenu = await this.service.fichierCiblage(fichier);
    res.setHeader(
      'Content-Type',
      fichier.endsWith('.png') ? 'image/png' : 'application/json',
    );
    // Données de référence, identiques pour tous : le navigateur peut les garder une heure.
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.send(contenu);
  }
}
