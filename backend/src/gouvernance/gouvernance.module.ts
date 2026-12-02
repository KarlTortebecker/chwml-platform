import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DemandeModification } from './entities/demande-modification.entity';
import { AccordPartage } from './entities/accord-partage.entity';
import { ParametreGouvernance } from './entities/parametre-gouvernance.entity';
import { UserRoleAssignment } from '../acces/entities/user-role-assignment.entity';
import { Localite } from '../geographie/entities/localite.entity';
import { FormationUtilisateur } from './formation/formation.entity';
import { FormationsService } from './formation/formations.service';
import { FormationsController } from './formation/formations.controller';
import { Incident } from './incidents/incident.entity';
import { IncidentsService } from './incidents/incidents.service';
import { AlertesService } from './incidents/alertes.service';
import { IncidentsController } from './incidents/incidents.controller';
import { DemandesModificationService } from './demandes-modification.service';
import { DemandesModificationController } from './demandes-modification.controller';
import { GouvernanceParametresService } from './gouvernance-parametres.service';
import { GouvernanceParametresController } from './gouvernance-parametres.controller';

/**
 * Gouvernance transverse (§10 du cahier des charges) : workflow de demande
 * de modification (soumettre / suivre / examiner / accepter / refuser, au
 * niveau attribut) et accords de partage de données.
 *
 * `DemandesModificationService` est exporté pour AscpModule : un PATCH sur
 * une fiche ASCp déjà validée n'applique pas la modification mais la
 * transforme en demandes (une par attribut). La dépendance est à sens
 * unique — ce module ne connaît pas AscpService, il n'utilise l'entité Ascp
 * que comme cible générique via l'EntityManager.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      DemandeModification,
      AccordPartage,
      ParametreGouvernance,
      UserRoleAssignment,
      Localite,
      FormationUtilisateur,
      Incident,
    ]),
  ],
  providers: [
    DemandesModificationService,
    GouvernanceParametresService,
    FormationsService,
    IncidentsService,
    AlertesService,
  ],
  controllers: [
    DemandesModificationController,
    GouvernanceParametresController,
    FormationsController,
    IncidentsController,
  ],
  exports: [
    DemandesModificationService,
    GouvernanceParametresService,
    FormationsService,
    TypeOrmModule,
  ],
})
export class GouvernanceModule {}
