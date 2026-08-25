import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EntiteCible } from '../entities/demande-modification.entity';
import { ModeGouvernance } from '../entities/parametre-gouvernance.entity';

/**
 * Définit le régime de gouvernance d'un attribut (§10 — Workflow). Les
 * attributs verrouillés sont refusés par le service, pas ici : le contrôle
 * doit valoir pour tous les appelants, y compris un futur import.
 */
export class DefinirParametreDto {
  @ApiProperty({ enum: EntiteCible })
  @IsEnum(EntiteCible)
  entiteType: EntiteCible;

  @ApiProperty({
    description: 'Chemin de propriété, ex. « statutFonctionnel »',
  })
  @IsString()
  @MaxLength(200)
  attribut: string;

  @ApiProperty({ enum: ModeGouvernance })
  @IsEnum(ModeGouvernance)
  mode: ModeGouvernance;

  @ApiPropertyOptional({ description: 'Motif du choix, tracé pour l’audit' })
  @IsOptional()
  @IsString()
  justification?: string;
}
