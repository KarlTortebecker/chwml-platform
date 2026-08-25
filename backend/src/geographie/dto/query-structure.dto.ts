import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

const versBooleen = ({ value }: { value: unknown }): unknown =>
  value === 'true' || value === '1' || value === true
    ? true
    : value === 'false' || value === '0' || value === false
      ? false
      : value;

export class QueryStructureDto {
  @ApiPropertyOptional({ description: 'Recherche sur le nom ou le code MFL' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description:
      'Restreint aux FOSA dont la localité descend de ce district (via le chemin hiérarchique)',
  })
  @IsOptional()
  @IsUUID()
  districtId?: string;

  @ApiPropertyOptional({
    description:
      'Restreint aux FOSA dont la localité descend de cette aire de santé',
  })
  @IsOptional()
  @IsUUID()
  aireSanteId?: string;

  @ApiPropertyOptional({
    default: false,
    description: 'Inclure les FOSA désactivées',
  })
  @IsOptional()
  @Transform(versBooleen)
  @IsBoolean()
  inclureInactives?: boolean = false;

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
