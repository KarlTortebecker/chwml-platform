import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBooleanString, IsEnum, IsOptional } from 'class-validator';
import { ModeImport } from '../entities/import-ascp.entity';

/** Champs texte du formulaire multipart qui accompagne le fichier. */
export class LancerImportDto {
  @ApiPropertyOptional({ enum: ModeImport, default: ModeImport.UPSERT })
  @IsOptional()
  @IsEnum(ModeImport)
  mode?: ModeImport;

  /** `true` : contrôler et compter sans rien écrire. */
  @ApiPropertyOptional({ default: 'true' })
  @IsOptional()
  @IsBooleanString()
  simulation?: string;

  /**
   * `true` : marquer les fiches importées comme validées (reprise validée par la
   * DOSTS). Exige la permission de validation finale ; `false` par défaut.
   */
  @ApiPropertyOptional({ default: 'false' })
  @IsOptional()
  @IsBooleanString()
  valider?: string;
}
