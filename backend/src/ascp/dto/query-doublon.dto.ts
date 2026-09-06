import {
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { StatutDoublon } from '../entities/doublon-candidat.entity';

export class QueryDoublonDto {
  @ApiPropertyOptional({ enum: StatutDoublon })
  @IsOptional()
  @IsEnum(StatutDoublon)
  statut?: StatutDoublon;

  @ApiPropertyOptional({ description: 'Score minimal, entre 0 et 1' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1)
  scoreMin?: number;

  @ApiPropertyOptional({ description: 'Paires impliquant cette fiche' })
  @IsOptional()
  @IsUUID()
  ascpId?: string;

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
