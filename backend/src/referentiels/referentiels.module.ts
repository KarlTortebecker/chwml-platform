import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ModuleFormation } from './entities/module-formation.entity';
import { Ressource } from './entities/ressource.entity';
import { ReferentielsService } from './referentiels.service';
import { ReferentielsController } from './referentiels.controller';

/**
 * Catalogues partagés (§9 sections IV et V) : modules de formation et
 * ressources (équipements/intrants). Édités par un administrateur, réutilisés
 * par tous les ASCp — d'où un module séparé de `ascp/`. Les deux catalogues
 * sont exposés en lecture pour le formulaire de saisie (§9 champs 44, 48-49
 * et 57) et seedés à partir des listes du cahier des charges.
 */
@Module({
  imports: [TypeOrmModule.forFeature([ModuleFormation, Ressource])],
  providers: [ReferentielsService],
  controllers: [ReferentielsController],
  exports: [TypeOrmModule],
})
export class ReferentielsModule {}
