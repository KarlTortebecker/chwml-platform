import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/entities/user.entity';
import { ChampBaseConfig } from './entities/champ-base-config.entity';
import { ChampFormulaire } from './entities/champ-formulaire.entity';
import { FormulaireVersion } from './entities/formulaire-version.entity';
import { FormulaireController } from './formulaire.controller';
import { FormulaireService } from './formulaire.service';

/**
 * Formulaire modifiable (cahier des charges §10, « gérer les attributs ») :
 * champs personnalisés, listes de valeurs, conditions, versions. Exporte le
 * service pour que la fiche ASC valide ses champs personnalisés.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      ChampFormulaire,
      ChampBaseConfig,
      FormulaireVersion,
      User,
    ]),
  ],
  providers: [FormulaireService],
  controllers: [FormulaireController],
  exports: [FormulaireService],
})
export class FormulaireModule {}
