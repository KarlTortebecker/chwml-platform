import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Localite } from './entities/localite.entity';
import { StructureSanitaire } from './entities/structure-sanitaire.entity';
import { LocalitesService } from './localites.service';
import { StructuresService } from './structures.service';
import { GeographieController } from './geographie.controller';

/**
 * Référentiel géographique (§9 section II et §10 « Localités & géographie »).
 *
 * La hiérarchie REGION → DEPARTEMENT → DISTRICT → ARRONDISSEMENT →
 * AIRE_DE_SANTE → QUARTIER alimente les champs 22 à 34 du formulaire ASCp, le
 * périmètre géographique du RBAC et les ventilations des tableaux de bord.
 * Régions et départements sont amorcés par `npm run seed:geo` ; les niveaux
 * inférieurs (districts, aires de santé) proviendront de la MFL (S16) via
 * l'import CSV exposé ici.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Localite, StructureSanitaire])],
  controllers: [GeographieController],
  providers: [LocalitesService, StructuresService],
  exports: [TypeOrmModule, LocalitesService, StructuresService],
})
export class GeographieModule {}
