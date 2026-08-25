import {
  IsOptional,
  IsString,
  IsEnum,
  IsInt,
  IsUUID,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  EntiteCible,
  StatutDemande,
} from '../entities/demande-modification.entity';

/**
 * Filtrage et recherche des demandes soumises (§10 — Workflow, obligatoire :
 * « consulter et suivre les demandes de modification qui ont été soumises,
 * y compris le filtrage et la recherche »). Bornes de pagination alignées sur
 * QueryAscpDto.
 */
export class QueryDemandeDto {
  @ApiPropertyOptional({ enum: StatutDemande })
  @IsOptional()
  @IsEnum(StatutDemande)
  statut?: StatutDemande;

  @ApiPropertyOptional({ enum: EntiteCible })
  @IsOptional()
  @IsEnum(EntiteCible)
  entiteType?: EntiteCible;

  @ApiPropertyOptional({
    description: 'Demandes portant sur une entité précise',
  })
  @IsOptional()
  @IsUUID()
  entiteId?: string;

  @ApiPropertyOptional({ description: 'Demandes soumises par un utilisateur' })
  @IsOptional()
  @IsUUID()
  soumisParId?: string;

  @ApiPropertyOptional({
    description:
      'Recherche sur l’attribut visé, le motif ou la valeur demandée',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  limit?: number = 20;
}
