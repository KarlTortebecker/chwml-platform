import {
  IsOptional,
  IsString,
  IsEnum,
  IsIn,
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

  @ApiPropertyOptional({ description: 'Âge minimum (années), inclus' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: i18nValidationMessage('validation.isInt') })
  @Min(0, { message: i18nValidationMessage('validation.min') })
  ageMin?: number;

  @ApiPropertyOptional({ description: 'Âge maximum (années), inclus' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: i18nValidationMessage('validation.isInt') })
  @Max(150, { message: i18nValidationMessage('validation.max') })
  ageMax?: number;

  @ApiPropertyOptional({
    description: 'Colonne de tri',
    enum: ['nomComplet', 'codeAscp', 'region', 'dateNaissance', 'createdAt'],
  })
  @IsOptional()
  @IsIn(['nomComplet', 'codeAscp', 'region', 'dateNaissance', 'createdAt'], {
    message: i18nValidationMessage('validation.isEnum'),
  })
  sortBy?: 'nomComplet' | 'codeAscp' | 'region' | 'dateNaissance' | 'createdAt';

  @ApiPropertyOptional({ description: 'Ordre de tri', enum: ['ASC', 'DESC'] })
  @IsOptional()
  @IsIn(['ASC', 'DESC'], {
    message: i18nValidationMessage('validation.isEnum'),
  })
  sortOrder?: 'ASC' | 'DESC';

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
