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
import { i18nValidationMessage } from 'nestjs-i18n';
import { TypeLocalite } from '../entities/localite.entity';

export class PointGeoDto {
  @ApiProperty({ example: 3.848 })
  @IsNumber({}, { message: i18nValidationMessage('validation.isNumber') })
  @Min(-90, { message: i18nValidationMessage('validation.min') })
  @Max(90, { message: i18nValidationMessage('validation.max') })
  lat: number;

  @ApiProperty({ example: 11.502 })
  @IsNumber({}, { message: i18nValidationMessage('validation.isNumber') })
  @Min(-180, { message: i18nValidationMessage('validation.min') })
  @Max(180, { message: i18nValidationMessage('validation.max') })
  lng: number;
}

export class CreateLocaliteDto {
  @ApiProperty({ example: 'Mfoundi' })
  @IsString({ message: i18nValidationMessage('validation.isString') })
  @IsNotEmpty({ message: i18nValidationMessage('validation.isNotEmpty') })
  nom: string;

  @ApiProperty({ enum: TypeLocalite })
  @IsEnum(TypeLocalite, { message: i18nValidationMessage('validation.isEnum') })
  type: TypeLocalite;

  @ApiPropertyOptional({
    description: "Code d'origine (INS/MFL) — clé de rapprochement des imports",
  })
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  codeSource?: string;

  @ApiPropertyOptional({
    description:
      'Localité parente ; doit être du type immédiatement supérieur (obligatoire sauf pour une REGION)',
  })
  @IsOptional()
  @IsUUID(undefined, { message: i18nValidationMessage('validation.isUuid') })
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
  @IsString({ message: i18nValidationMessage('validation.isString') })
  validiteDebut?: string;
}
