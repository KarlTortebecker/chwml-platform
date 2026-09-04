import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { i18nValidationMessage } from 'nestjs-i18n';
import { EntiteCible } from '../entities/demande-modification.entity';
import { ModeGouvernance } from '../entities/parametre-gouvernance.entity';

/**
 * Définit le régime de gouvernance d'un attribut (§10 — Workflow). Les
 * attributs verrouillés sont refusés par le service, pas ici : le contrôle
 * doit valoir pour tous les appelants, y compris un futur import.
 */
export class DefinirParametreDto {
  @ApiProperty({ enum: EntiteCible })
  @IsEnum(EntiteCible, { message: i18nValidationMessage('validation.isEnum') })
  entiteType: EntiteCible;

  @ApiProperty({
    description: 'Chemin de propriété, ex. « statutFonctionnel »',
  })
  @IsString({ message: i18nValidationMessage('validation.isString') })
  @MaxLength(200, { message: i18nValidationMessage('validation.maxLength') })
  attribut: string;

  @ApiProperty({ enum: ModeGouvernance })
  @IsEnum(ModeGouvernance, {
    message: i18nValidationMessage('validation.isEnum'),
  })
  mode: ModeGouvernance;

  @ApiPropertyOptional({ description: 'Motif du choix, tracé pour l’audit' })
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  justification?: string;
}
