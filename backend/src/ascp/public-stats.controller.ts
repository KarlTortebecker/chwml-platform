import { Controller, Get, Header } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AscpService } from './ascp.service';

/**
 * Chiffres agrégés affichés sur la page de connexion, avant toute
 * authentification. Pas de donnée nominative : deux compteurs, comme le
 * « tableau de bord public » de la politique de partage des données (§2.6 du
 * manuel de gouvernance).
 */
@ApiTags('public')
@Controller('public')
export class PublicStatsController {
  constructor(private readonly ascpService: AscpService) {}

  @Get('stats')
  @Header('Cache-Control', 'public, max-age=60')
  @ApiOperation({ summary: 'Effectif total et nombre de régions couvertes' })
  stats() {
    return this.ascpService.statsPubliques();
  }
}
