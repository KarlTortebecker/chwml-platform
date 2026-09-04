import {
  IsEmail,
  IsString,
  MinLength,
  IsUUID,
  IsOptional,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { i18nValidationMessage } from 'nestjs-i18n';

export class CreateUserDto {
  @ApiProperty({ example: 'karlin@sntpartners.cm' })
  @IsEmail({}, { message: i18nValidationMessage('validation.isEmail') })
  email: string;

  @ApiProperty({ minLength: 8 })
  @IsString({ message: i18nValidationMessage('validation.isString') })
  @MinLength(8, { message: i18nValidationMessage('validation.minLength') })
  password: string;

  @ApiProperty({ example: 'TCHOUMI' })
  @IsString({ message: i18nValidationMessage('validation.isString') })
  nom: string;

  @ApiProperty({ example: 'Karlin' })
  @IsString({ message: i18nValidationMessage('validation.isString') })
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
}
