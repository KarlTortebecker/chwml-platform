import {
  IsDateString,
  IsEmail,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { i18nValidationMessage } from 'nestjs-i18n';
import { OrganisateurFormation, ResultatFormation } from './formation.entity';

/** Ligne du journal de formation (POS-07). La dérogation n'est pas saisissable ici : elle naît de la création du compte. */
export class CreateFormationDto {
  @ApiProperty({ example: 'agent.aire@exemple.cm' })
  @IsEmail({}, { message: i18nValidationMessage('validation.isEmail') })
  email: string;

  @ApiProperty({ example: 'KAMGA Josiane' })
  @IsString({ message: i18nValidationMessage('validation.isString') })
  @MinLength(2, { message: i18nValidationMessage('validation.minLength') })
  @MaxLength(200)
  nomComplet: string;

  @ApiPropertyOptional({ description: 'Profil visé (code de rôle)' })
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  @MaxLength(60)
  profil?: string;

  @ApiPropertyOptional({
    description: 'Structure d’origine (structure extérieure au MINSANTE)',
  })
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  @MaxLength(200)
  structure?: string;

  @ApiProperty({ enum: OrganisateurFormation })
  @IsEnum(OrganisateurFormation, {
    message: i18nValidationMessage('validation.isEnum'),
  })
  organisateur: OrganisateurFormation;

  @ApiProperty({
    example: '2026-12-03',
    description: 'Date de la session (AAAA-MM-JJ)',
  })
  @IsDateString(
    {},
    { message: i18nValidationMessage('validation.isDateString') },
  )
  dateSession: string;

  @ApiPropertyOptional({ description: 'Modules ou supports suivis' })
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  @MaxLength(2000)
  modules?: string;

  @ApiProperty({
    enum: [ResultatFormation.VALIDEE, ResultatFormation.NON_VALIDEE],
  })
  @IsIn([ResultatFormation.VALIDEE, ResultatFormation.NON_VALIDEE], {
    message: i18nValidationMessage('validation.isEnum'),
  })
  resultat: ResultatFormation.VALIDEE | ResultatFormation.NON_VALIDEE;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  @MaxLength(2000)
  commentaire?: string;
}
