import {
  IsOptional,
  IsString,
  IsEnum,
  IsInt,
  IsUUID,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { i18nValidationMessage } from 'nestjs-i18n';
import { StatutASC, Sexe } from '../entities/ascp.entity';

export class QueryAscpDto {
  @ApiPropertyOptional({
    description: 'Recherche sur nom complet, prénom ou code ASCp',
  })
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  search?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID(undefined, { message: i18nValidationMessage('validation.isUuid') })
  structureRattachementActuelleId?: string;

  @ApiPropertyOptional({ enum: StatutASC })
  @IsOptional()
  @IsEnum(StatutASC, { message: i18nValidationMessage('validation.isEnum') })
  statut?: StatutASC;

  @ApiPropertyOptional({ enum: Sexe })
  @IsOptional()
  @IsEnum(Sexe, { message: i18nValidationMessage('validation.isEnum') })
  sexe?: Sexe;

  @ApiPropertyOptional({
    description: 'Filtrer par région de résidence (adresse_region)',
  })
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  region?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: i18nValidationMessage('validation.isInt') })
  @Min(1, { message: i18nValidationMessage('validation.min') })
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: i18nValidationMessage('validation.isInt') })
  @Min(1, { message: i18nValidationMessage('validation.min') })
  @Max(500, { message: i18nValidationMessage('validation.max') })
  limit?: number = 20;
}
