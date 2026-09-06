import {
  IsOptional,
  IsString,
  IsIn,
  IsInt,
  IsUUID,
  IsDateString,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { TypeOperationAudit } from '../entities/audit-log.entity';
import { TypeActionAudit } from '../../ascp/entities/ascp-audit-log.entity';

/**
 * Le journal consultable réunit deux tables aux vocabulaires distincts :
 * `audit_log` parle en opérations SQL (INSERT/UPDATE/REMOVE), `ascp_audit_log`
 * en actions métier (CREATION, VALIDATION, REJET…). Le filtre accepte les deux
 * — l'utilisateur choisit un libellé dans l'interface, pas une table.
 */
export const ACTIONS_AUDIT = [
  ...Object.values(TypeOperationAudit),
  ...Object.values(TypeActionAudit),
] as const;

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

  @ApiPropertyOptional({ enum: ACTIONS_AUDIT })
  @IsOptional()
  @IsIn(ACTIONS_AUDIT)
  operation?: string;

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
