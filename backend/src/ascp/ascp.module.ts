import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Ascp } from './entities/ascp.entity';
import { CategorieAscp } from './entities/categorie-ascp.entity';
import { Affectation } from './entities/affectation.entity';
import { ZoneIntervention } from './entities/zone-intervention.entity';
import { ParcoursFormation } from './entities/parcours-formation.entity';
import { ValidationModule as ValidationModuleEntity } from './entities/validation-module.entity';
import { Activite } from './entities/activite.entity';
import { Supervision } from './entities/supervision.entity';
import { Contrat } from './entities/contrat.entity';
import { DifficulteRencontree } from './entities/difficulte-rencontree.entity';
import { DotationRessource } from './entities/dotation-ressource.entity';
import { DoublonCandidat } from './entities/doublon-candidat.entity';
import { AscpAuditLog } from './entities/ascp-audit-log.entity';
import { AscpService } from './ascp.service';
import { AscpController } from './ascp.controller';

/**
 * Agrégat ASCp (§9 sections I, III, IV, V du cahier des charges) —
 * remplace l'ancien module `agents/` (entité plate). Seul `Ascp` a un
 * service/contrôleur pour l'instant ; les entités liées (catégories,
 * formation, activités, dotations…) sont enregistrées pour la génération du
 * schéma, leurs endpoints dédiés viendront avec les écrans correspondants.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Ascp,
      CategorieAscp,
      Affectation,
      ZoneIntervention,
      ParcoursFormation,
      ValidationModuleEntity,
      Activite,
      Supervision,
      Contrat,
      DifficulteRencontree,
      DotationRessource,
      DoublonCandidat,
      AscpAuditLog,
    ]),
  ],
  providers: [AscpService],
  controllers: [AscpController],
  exports: [TypeOrmModule],
})
export class AscpModule {}
