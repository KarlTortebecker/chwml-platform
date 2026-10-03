import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

/** Rejet d'une fiche dans la chaîne de validation : le motif est obligatoire. */
export class RejeterAscpDto {
  @ApiProperty({
    description:
      'Motif du rejet, restitué à l’auteur de la fiche pour correction',
    minLength: 3,
    maxLength: 1000,
  })
  @IsString({ message: i18nValidationMessage('validation.isString') })
  @MinLength(3, { message: i18nValidationMessage('validation.minLength') })
  @MaxLength(1000, { message: i18nValidationMessage('validation.maxLength') })
  motif: string;
}
