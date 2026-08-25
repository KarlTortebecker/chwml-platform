import { IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Le §10 parle de « ajouter, modifier, désactiver » et la hiérarchie est
 * versionnée par `validiteFin` : on ferme le nœud à une date, on ne le
 * supprime jamais physiquement.
 */
export class DesactiverLocaliteDto {
  @ApiPropertyOptional({
    example: '2026-12-31',
    description:
      'Date de fin de validité (AAAA-MM-JJ) ; par défaut, la date du jour',
  })
  @IsOptional()
  @IsString()
  validiteFin?: string;
}
