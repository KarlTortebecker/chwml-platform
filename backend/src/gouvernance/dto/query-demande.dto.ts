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
import {
  EntiteCible,
  StatutDemande,
} from '../entities/demande-modification.entity';

/**
 * Filtrage et recherche des demandes soumises (§10 — Workflow, obligatoire :
 * « consulter et suivre les demandes de modification qui ont été soumises,
 * y compris le filtrage et la recherche »). Bornes de pagination alignées sur
 * QueryAscpDto.
 */
export class QueryDemandeDto {
  @ApiPropertyOptional({ enum: StatutDemande })
  @IsOptional()
  @IsEnum(StatutDemande, {
    message: i18nValidationMessage('validation.isEnum'),
  })
  statut?: StatutDemande;

  @ApiPropertyOptional({ enum: EntiteCible })
  @IsOptional()
  @IsEnum(EntiteCible, { message: i18nValidationMessage('validation.isEnum') })
  entiteType?: EntiteCible;

  @ApiPropertyOptional({
    description: 'Demandes portant sur une entité précise',
  })
  @IsOptional()
  @IsUUID(undefined, { message: i18nValidationMessage('validation.isUuid') })
  entiteId?: string;

  @ApiPropertyOptional({ description: 'Demandes soumises par un utilisateur' })
  @IsOptional()
  @IsUUID(undefined, { message: i18nValidationMessage('validation.isUuid') })
  soumisParId?: string;

  @ApiPropertyOptional({
    description:
      'Recherche sur l’attribut visé, le motif ou la valeur demandée',
  })
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  search?: string;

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
