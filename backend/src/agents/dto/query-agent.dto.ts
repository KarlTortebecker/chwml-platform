import { IsOptional, IsString, IsEnum, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { StatutActivite } from '../entities/agent.entity';

export class QueryAgentDto {
  @ApiPropertyOptional() @IsOptional() @IsString() search?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() region?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() departement?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() arrondissement?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() aireDeService?: string;
  @ApiPropertyOptional({ enum: StatutActivite }) @IsOptional() @IsEnum(StatutActivite) statut?: StatutActivite;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit?: number = 20;
}
