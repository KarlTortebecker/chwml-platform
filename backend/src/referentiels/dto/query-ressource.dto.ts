import { IsOptional, IsEnum } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { CategorieRessource } from '../entities/ressource.entity';

/**
 * §9 champs 48 (équipements) et 49 (intrants et médicaments) : les deux
 * listes de cases à cocher partagent la table `ressources` et se distinguent
 * par `categorie` — le formulaire les affiche en deux blocs séparés.
 */
export class QueryRessourceDto {
  @ApiPropertyOptional({ enum: CategorieRessource })
  @IsOptional()
  @IsEnum(CategorieRessource)
  categorie?: CategorieRessource;
}
