import { IsEnum, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { i18nValidationMessage } from 'nestjs-i18n';

/**
 * §10 « Importation » : « Spécifier le type d'importation (nouvelles
 * informations, mise à jour d'informations existantes) ».
 */
export enum ModeImport {
  /** N'insère que les codes source absents ; ignore les lignes déjà connues. */
  CREATION = 'CREATION',
  /** Ne met à jour que les codes source déjà présents ; ignore les nouveaux. */
  MISE_A_JOUR = 'MISE_A_JOUR',
  /** Crée ou met à jour selon le cas (défaut). */
  UPSERT = 'UPSERT',
}

export class ImportLocalitesDto {
  @ApiPropertyOptional({ enum: ModeImport, default: ModeImport.UPSERT })
  @IsOptional()
  @IsEnum(ModeImport, { message: i18nValidationMessage('validation.isEnum') })
  mode?: ModeImport = ModeImport.UPSERT;
}

/** Une ligne rejetée n'interrompt jamais le traitement du fichier. */
export interface RejetImport {
  ligne: number;
  motif: string;
}

export interface RapportImport {
  crees: number;
  misAJour: number;
  ignores: number;
  rejets: RejetImport[];
}
