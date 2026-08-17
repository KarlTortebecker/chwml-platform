import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Localite } from './entities/localite.entity';
import { StructureSanitaire } from './entities/structure-sanitaire.entity';

/**
 * Référentiel géographique (§9 section II du cahier des charges).
 * Module d'entités uniquement pour l'instant : ces données sont envisagées
 * comme synchronisées depuis la MFL (voir docs/analyse-technique-modele-domaine-ASCp.md),
 * le service/contrôleur d'import viendra dans une itération ultérieure.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Localite, StructureSanitaire])],
  exports: [TypeOrmModule],
})
export class GeographieModule {}
