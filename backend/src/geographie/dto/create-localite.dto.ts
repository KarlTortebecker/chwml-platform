import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TypeLocalite } from '../entities/localite.entity';

export class PointGeoDto {
  @ApiProperty({ example: 3.848 })
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat: number;

  @ApiProperty({ example: 11.502 })
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng: number;
}

export class CreateLocaliteDto {
  @ApiProperty({ example: 'Mfoundi' })
  @IsString()
  @IsNotEmpty()
  nom: string;

  @ApiProperty({ enum: TypeLocalite })
  @IsEnum(TypeLocalite)
  type: TypeLocalite;

  @ApiPropertyOptional({
    description: "Code d'origine (INS/MFL) — clé de rapprochement des imports",
  })
  @IsOptional()
  @IsString()
  codeSource?: string;

  @ApiPropertyOptional({
    description:
      'Localité parente ; doit être du type immédiatement supérieur (obligatoire sauf pour une REGION)',
  })
  @IsOptional()
  @IsUUID()
  parentId?: string;

  @ApiPropertyOptional({
    type: PointGeoDto,
    description: 'Centroïde de la localité',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => PointGeoDto)
  geometrie?: PointGeoDto;

  @ApiPropertyOptional({
    example: '2026-01-01',
    description: 'Début de validité (AAAA-MM-JJ)',
  })
  @IsOptional()
  @IsString()
  validiteDebut?: string;
}
