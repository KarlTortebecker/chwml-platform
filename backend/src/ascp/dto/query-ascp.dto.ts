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
import { StatutASC } from '../entities/ascp.entity';

export class QueryAscpDto {
  @ApiPropertyOptional({
    description: 'Recherche sur nom complet, prénom ou code ASCp',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  structureRattachementActuelleId?: string;

  @ApiPropertyOptional({ enum: StatutASC })
  @IsOptional()
  @IsEnum(StatutASC)
  statut?: StatutASC;

  @ApiPropertyOptional({ description: 'Filtrer par région de résidence (adresse_region)' })
  @IsOptional()
  @IsString()
  region?: string;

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
  @Max(100)
  limit?: number = 20;
}
