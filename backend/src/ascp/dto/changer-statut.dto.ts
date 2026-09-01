import { IsEnum, IsDateString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { i18nValidationMessage } from 'nestjs-i18n';
import { StatutASC } from '../entities/ascp.entity';

/**
 * §6.5 / §10 — « gérer le statut opérationnel d'un ASC (actif, inactif,
 * décédé) avec dates d'effet ». La date d'effet est obligatoire : sans elle,
 * l'historique de statut n'est pas exploitable (à quelle date l'agent a-t-il
 * cessé d'être actif ?).
 */
export class ChangerStatutDto {
  @ApiProperty({ enum: StatutASC })
  @IsEnum(StatutASC, { message: i18nValidationMessage('validation.isEnum') })
  statut: StatutASC;

  @ApiProperty({ example: '2026-03-01' })
  @IsDateString(
    {},
    { message: i18nValidationMessage('validation.isDateString') },
  )
  dateEffet: string;
}
