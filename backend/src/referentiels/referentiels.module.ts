import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ModuleFormation } from './entities/module-formation.entity';
import { Ressource } from './entities/ressource.entity';
import { ReferentielsService } from './referentiels.service';
import { ReferentielsController } from './referentiels.controller';

/**
 * Catalogues partagés (§9 sections IV et V) : modules de formation et
 * ressources (équipements/intrants). Édités par un administrateur, réutilisés
 * par tous les ASCp — d'où un module séparé de `ascp/`. Seul ModuleFormation
 * a un endpoint de lecture pour l'instant (formulaire S9) ; Ressource reste
 * entité-seule (dotations en équipements/intrants hors périmètre S9).
 */
@Module({
  imports: [TypeOrmModule.forFeature([ModuleFormation, Ressource])],
  providers: [ReferentielsService],
  controllers: [ReferentielsController],
  exports: [TypeOrmModule],
})
export class ReferentielsModule {}
