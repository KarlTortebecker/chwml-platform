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
import { BesoinRenforcement } from './entities/besoin-renforcement.entity';
import { DoublonCandidat } from './entities/doublon-candidat.entity';
import { AscpAuditLog } from './entities/ascp-audit-log.entity';
import { Role } from '../acces/entities/role.entity';
import { Localite } from '../geographie/entities/localite.entity';
import { UserRoleAssignment } from '../acces/entities/user-role-assignment.entity';
import { Ressource } from '../referentiels/entities/ressource.entity';
import { ModuleFormation } from '../referentiels/entities/module-formation.entity';
import { GouvernanceModule } from '../gouvernance/gouvernance.module';
import { FormulaireModule } from '../formulaire/formulaire.module';
import { AscpService } from './ascp.service';
import { AscpController } from './ascp.controller';
import { DoublonsService } from './doublons.service';
import { DoublonsController } from './doublons.controller';
import { AnalyticsService } from './analytics.service';
import { IndicateursComplementairesService } from './indicateurs-complementaires.service';
import { PerimetreService } from './perimetre.service';
import { AnalyticsController } from './analytics.controller';
import { PublicStatsController } from './public-stats.controller';
import { ImportAscp } from './entities/import-ascp.entity';
import { ImportAscpService } from './import/import-ascp.service';
import { ImportAscpController } from './import/import-ascp.controller';

/**
 * Agrégat ASCp (§9 sections I à V du cahier des charges) — remplace l'ancien
 * module `agents/` (entité plate). Seul `Ascp` a un contrôleur ; les entités
 * liées (catégories, formation, activités, dotations…) sont saisies et mises
 * à jour au travers de la fiche, pas par des endpoints dédiés (voir le
 * contrat de remplacement documenté sur AscpService.update).
 *
 * `Role` est enregistré ici en lecture seule pour l'indicateur
 * `masquageChampsSensibles` appliqué à l'historique (§10 — masquage des
 * champs sensibles). GouvernanceModule fournit le workflow de demande de
 * modification déclenché par un PATCH sur une fiche validée.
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
      BesoinRenforcement,
      DoublonCandidat,
      AscpAuditLog,
      Role,
      Localite,
      UserRoleAssignment,
      ModuleFormation,
      Ressource,
      ImportAscp,
    ]),
    GouvernanceModule,
    FormulaireModule,
  ],
  providers: [
    AscpService,
    DoublonsService,
    AnalyticsService,
    IndicateursComplementairesService,
    PerimetreService,
    ImportAscpService,
  ],
  // AnalyticsController AVANT AscpController : sa route /ascp/analytics doit
  // être résolue avant que /ascp/:id de AscpController ne capture "analytics"
  // comme identifiant (Nest résout les contrôleurs dans l'ordre déclaré ici).
  controllers: [
    DoublonsController,
    AnalyticsController,
    ImportAscpController,
    AscpController,
    PublicStatsController,
  ],
  exports: [TypeOrmModule, PerimetreService],
})
export class AscpModule {}
