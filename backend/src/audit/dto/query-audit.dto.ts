import {
  IsOptional,
  IsString,
  IsEnum,
  IsInt,
  IsUUID,
  IsDateString,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { TypeOperationAudit } from '../entities/audit-log.entity';

export class QueryAuditDto {
  @ApiPropertyOptional({
    description: 'Nom de la classe entité (ex. User, Role)',
  })
  @IsOptional()
  @IsString()
  entite?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  entiteId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  utilisateurId?: string;

  @ApiPropertyOptional({ enum: TypeOperationAudit })
  @IsOptional()
  @IsEnum(TypeOperationAudit)
  operation?: TypeOperationAudit;

  @ApiPropertyOptional({ description: 'Horodatage minimum (ISO 8601)' })
  @IsOptional()
  @IsDateString()
  dateDebut?: string;

  @ApiPropertyOptional({ description: 'Horodatage maximum (ISO 8601)' })
  @IsOptional()
  @IsDateString()
  dateFin?: string;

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
