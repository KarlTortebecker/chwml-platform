import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ReferentielsService } from './referentiels.service';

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
}
