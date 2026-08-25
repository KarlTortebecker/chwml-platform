import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ReferentielsService } from './referentiels.service';
import { QueryRessourceDto } from './dto/query-ressource.dto';

/**
 * Catalogues de référence en lecture seule (§9 section IV) — ouverts à tout
 * utilisateur authentifié, pas de permission dédiée : ce sont des données
 * nécessaires au remplissage du formulaire ASCp, pas une ressource sensible.
 * La gestion (création/modification) de ces catalogues reste réservée à
 * REFERENTIEL_MANAGE, hors périmètre de ce lot (voir S11).
 */
@ApiTags('referentiels')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('referentiels')
export class ReferentielsController {
  constructor(private readonly referentielsService: ReferentielsService) {}

  @Get('modules-formation')
  findModulesFormation() {
    return this.referentielsService.findModulesFormation();
  }

  @Get('ressources')
  @ApiOperation({
    summary:
      'Équipements (§9 champ 48) et intrants/médicaments de base (§9 champ 49)',
  })
  findRessources(@Query() query: QueryRessourceDto) {
    return this.referentielsService.findRessources(query.categorie);
  }
}
