import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DemandeModification } from './entities/demande-modification.entity';
import { AccordPartage } from './entities/accord-partage.entity';
import { ParametreGouvernance } from './entities/parametre-gouvernance.entity';
import { UserRoleAssignment } from '../acces/entities/user-role-assignment.entity';
import { Localite } from '../geographie/entities/localite.entity';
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
    ]),
  ],
  providers: [DemandesModificationService, GouvernanceParametresService],
  controllers: [
    DemandesModificationController,
    GouvernanceParametresController,
  ],
  exports: [
    DemandesModificationService,
    GouvernanceParametresService,
    TypeOrmModule,
  ],
})
export class GouvernanceModule {}
