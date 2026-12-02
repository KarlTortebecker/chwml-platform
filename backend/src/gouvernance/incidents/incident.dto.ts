import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { i18nValidationMessage } from 'nestjs-i18n';
import { CategorieIncident, GraviteIncident } from './incident.entity';

export class CreateIncidentDto {
  @ApiProperty({ example: 'Échec de connexion répété' })
  @IsString({ message: i18nValidationMessage('validation.isString') })
  @MinLength(3, { message: i18nValidationMessage('validation.minLength') })
  @MaxLength(200)
  titre: string;

  @ApiProperty()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  @MinLength(3, { message: i18nValidationMessage('validation.minLength') })
  @MaxLength(4000)
  description: string;

  @ApiProperty({ enum: CategorieIncident })
  @IsEnum(CategorieIncident, {
    message: i18nValidationMessage('validation.isEnum'),
  })
  categorie: CategorieIncident;

  @ApiProperty({
    description: 'Nom et contact de la personne qui a signalé l’incident',
  })
  @IsString({ message: i18nValidationMessage('validation.isString') })
  @MinLength(2, { message: i18nValidationMessage('validation.minLength') })
  @MaxLength(200)
  signalePar: string;

  @ApiPropertyOptional({
    description:
      'Date et heure de réception du signalement (par défaut : maintenant)',
  })
  @IsOptional()
  @IsDateString(
    {},
    { message: i18nValidationMessage('validation.isDateString') },
  )
  signaleLe?: string;
}

export class AccuserIncidentDto {
  @ApiProperty({ enum: GraviteIncident })
  @IsEnum(GraviteIncident, {
    message: i18nValidationMessage('validation.isEnum'),
  })
  gravite: GraviteIncident;
}

export class ReclasserIncidentDto extends AccuserIncidentDto {
  @ApiProperty({ description: 'Pourquoi la gravité change' })
  @IsString({ message: i18nValidationMessage('validation.isString') })
  @MinLength(10, { message: i18nValidationMessage('validation.minLength') })
  @MaxLength(1000)
  motif: string;
}

export class TransmettreIncidentDto {
  @ApiProperty({
    description: 'Fournisseur de la plateforme à qui l’incident est transmis',
  })
  @IsString({ message: i18nValidationMessage('validation.isString') })
  @MinLength(2, { message: i18nValidationMessage('validation.minLength') })
  @MaxLength(200)
  transmisA: string;
}

export class ResoudreIncidentDto {
  @ApiProperty()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  @MinLength(3, { message: i18nValidationMessage('validation.minLength') })
  @MaxLength(4000)
  resolution: string;
}
