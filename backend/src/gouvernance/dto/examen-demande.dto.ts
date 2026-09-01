import { IsOptional, IsString, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { i18nValidationMessage } from 'nestjs-i18n';

/**
 * Commentaire d'examen renvoyé au demandeur (§10 — Workflow : « fournir les
 * informations nécessaires pour assurer le suivi auprès de l'utilisateur qui
 * a soumis la demande »). Optionnel à l'approbation, obligatoire au refus :
 * un refus sans motif est inexploitable pour celui qui a soumis la demande.
 */
export class ApprouverDemandeDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  commentaire?: string;
}

export class RefuserDemandeDto {
  @ApiProperty({ description: 'Motif du refus, restitué au demandeur' })
  @IsString({ message: i18nValidationMessage('validation.isString') })
  @MinLength(3, { message: i18nValidationMessage('validation.minLength') })
  commentaire: string;
}
