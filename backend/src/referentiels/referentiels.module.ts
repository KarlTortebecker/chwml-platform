import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ModuleFormation } from './entities/module-formation.entity';
import { Ressource } from './entities/ressource.entity';

/**
 * Catalogues partagés (§9 sections IV et V) : modules de formation et
 * ressources (équipements/intrants). Édités par un administrateur, réutilisés
 * par tous les ASCp — d'où un module séparé de `ascp/`.
 */
@Module({
  imports: [TypeOrmModule.forFeature([ModuleFormation, Ressource])],
  exports: [TypeOrmModule],
})
export class ReferentielsModule {}
