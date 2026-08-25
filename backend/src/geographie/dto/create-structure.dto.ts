import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CategorieStructure } from '../entities/structure-sanitaire.entity';
import { PointGeoDto } from './create-localite.dto';

/** FOSA de rattachement — §9 champs 28 à 32. */
export class CreateStructureDto {
  @ApiProperty({ example: 'CSI de Mokolo' })
  @IsString()
  @IsNotEmpty()
  nom: string;

  @ApiPropertyOptional({
    description: 'Identifiant MFL, clé de rapprochement (§9 champ 28)',
  })
  @IsOptional()
  @IsString()
  codeMfl?: string;

  @ApiPropertyOptional({
    description:
      'Niveau de la FOSA — CSI, CMA, hôpital de district… (§9 champ 29)',
  })
  @IsOptional()
  @IsString()
  niveau?: string;

  @ApiPropertyOptional({
    enum: CategorieStructure,
    description: 'Nature juridique (§9 champ 30)',
  })
  @IsOptional()
  @IsEnum(CategorieStructure)
  categorie?: CategorieStructure;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  statut?: string;

  @ApiPropertyOptional({ description: 'Quartier de la FOSA (§9 champ 31)' })
  @IsOptional()
  @IsUUID()
  localiteId?: string;

  @ApiPropertyOptional({
    type: PointGeoDto,
    description: 'Coordonnées GPS (§9 champ 32)',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => PointGeoDto)
  geolocalisation?: PointGeoDto;
}
