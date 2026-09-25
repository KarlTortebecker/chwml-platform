import { IsInt, IsOptional, Matches, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { i18nValidationMessage } from 'nestjs-i18n';
import { FiltresGeoDto } from './query-ascp.dto';

/** `<horodatage>|<uuid>` — opaque pour le client, renvoyé tel quel par le serveur. */
const MOTIF_CURSEUR =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}\|[0-9a-f-]{36}$/i;

/**
 * Téléchargement incrémental des fiches pour la copie locale hors ligne. La
 * zone à embarquer se choisit avec les mêmes filtres géographiques que la
 * liste : le périmètre des rôles n'est pas encore appliqué côté service, et
 * l'appareil n'a de toute façon pas à recevoir les ~32 000 fiches du pays.
 */
export class QuerySyncDto extends FiltresGeoDto {
  @ApiPropertyOptional({
    description:
      'Curseur de fin de la synchronisation précédente : ne renvoie que ce qui a changé depuis (avec un léger recouvrement, le rejeu est idempotent)',
  })
  @IsOptional()
  @Matches(MOTIF_CURSEUR, {
    message: i18nValidationMessage('validation.isString'),
  })
  since?: string;

  @ApiPropertyOptional({
    description: 'Curseur de pagination : `next` de la page précédente',
  })
  @IsOptional()
  @Matches(MOTIF_CURSEUR, {
    message: i18nValidationMessage('validation.isString'),
  })
  cursor?: string;

  @ApiPropertyOptional({ default: 100, maximum: 200 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: i18nValidationMessage('validation.isInt') })
  @Min(1, { message: i18nValidationMessage('validation.min') })
  @Max(200, { message: i18nValidationMessage('validation.max') })
  limit?: number = 100;
}
