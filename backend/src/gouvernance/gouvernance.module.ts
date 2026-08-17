import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DemandeModification } from './entities/demande-modification.entity';
import { AccordPartage } from './entities/accord-partage.entity';

/**
 * Gouvernance transverse (§10 du cahier des charges) : workflow de demande
 * de modification et accords de partage de données. Module d'entités
 * uniquement pour l'instant — service/contrôleur à ajouter avec le workflow
 * d'examen (soumettre/approuver/refuser).
 */
@Module({
  imports: [TypeOrmModule.forFeature([DemandeModification, AccordPartage])],
  exports: [TypeOrmModule],
})
export class GouvernanceModule {}
