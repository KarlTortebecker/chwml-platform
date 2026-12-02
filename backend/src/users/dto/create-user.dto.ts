import {
  IsEmail,
  IsString,
  MinLength,
  IsUUID,
  IsOptional,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { i18nValidationMessage } from 'nestjs-i18n';
import { EmailNormalise } from '../../common/email';

export class CreateUserDto {
  @ApiProperty({ example: 'karlin@sntpartners.cm' })
  @EmailNormalise()
  @IsEmail({}, { message: i18nValidationMessage('validation.isEmail') })
  email: string;

  @ApiProperty({ minLength: 8 })
  @IsString({ message: i18nValidationMessage('validation.isString') })
  @MinLength(8, { message: i18nValidationMessage('validation.minLength') })
  password: string;

  @ApiProperty({ example: 'TCHOUMI' })
  @IsString({ message: i18nValidationMessage('validation.isString') })
  @MaxLength(100)
  nom: string;

  @ApiProperty({ example: 'Karlin' })
  @IsString({ message: i18nValidationMessage('validation.isString') })
  @MaxLength(100)
  prenom: string;

  // Affectation de rôle initiale optionnelle, en une seule requête. Le
  // compte est de toute façon utilisable sans rôle (accès minimal, menu
  // vide) — les rôles s'ajoutent/se révoquent ensuite via
  // POST/DELETE /acces/affectations.
  @ApiPropertyOptional({
    description: 'Rôle à affecter immédiatement au compte créé',
  })
  @IsOptional()
  @IsUUID(undefined, { message: i18nValidationMessage('validation.isUuid') })
  roleId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID(undefined, { message: i18nValidationMessage('validation.isUuid') })
  perimetreLocaliteId?: string;

  // POS-07 : sans formation validée au journal, le compte n'est créé que sur dérogation motivée, elle aussi consignée.
  @ApiPropertyOptional({
    description:
      'Justification d’une dérogation à la formation préalable (POS-07), si aucune formation validée n’est enregistrée',
  })
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  @MaxLength(1000)
  derogationFormation?: string;
}
