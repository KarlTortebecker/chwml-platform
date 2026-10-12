import { IsBoolean, IsEnum, IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { i18nValidationMessage } from 'nestjs-i18n';
import { ModeSynchroMfl } from '../entities/synchro-mfl.entity';

export class SynchroniserMflDto {
  @ApiPropertyOptional({
    enum: ModeSynchroMfl,
    default: ModeSynchroMfl.INCREMENTAL,
    description:
      "INCREMENTAL reprend après la dernière synchronisation réussie (PatchDate) ; sans elle, l'export est complet.",
  })
  @IsOptional()
  @IsEnum(ModeSynchroMfl, {
    message: i18nValidationMessage('validation.isEnum'),
  })
  mode?: ModeSynchroMfl;

  @ApiPropertyOptional({
    default: true,
    description:
      'Simulation : tout est calculé, rapport compris, puis annulé. Vrai par défaut : une écriture se demande explicitement.',
  })
  @IsOptional()
  @IsBoolean({ message: i18nValidationMessage('validation.isBoolean') })
  simuler?: boolean;

  @ApiPropertyOptional({
    description:
      "Export complet seulement : désactive les FOSA connues qui ne figurent plus dans l'export.",
  })
  @IsOptional()
  @IsBoolean({ message: i18nValidationMessage('validation.isBoolean') })
  desactiverAbsentes?: boolean;

  @ApiPropertyOptional({ description: 'Filtre IdRegion de la MFL' })
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  idRegion?: string;

  @ApiPropertyOptional({ description: 'Filtre IdDistrict de la MFL' })
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  idDistrict?: string;
}
