import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { TypeLocalite } from '../entities/localite.entity';

/** `?inclureInactives=true` — accepte aussi 1/0 depuis une query string. */
const versBooleen = ({ value }: { value: unknown }): unknown =>
  value === 'true' || value === '1' || value === true
    ? true
    : value === 'false' || value === '0' || value === false
      ? false
      : value;

export class QueryLocaliteDto {
  @ApiPropertyOptional({ enum: TypeLocalite })
  @IsOptional()
  @IsEnum(TypeLocalite)
  type?: TypeLocalite;

  @ApiPropertyOptional({
    description: 'Filtrer sur les enfants directs de cette localité',
  })
  @IsOptional()
  @IsUUID()
  parentId?: string;

  @ApiPropertyOptional({
    description: 'Recherche sur le nom ou le code source',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    default: false,
    description:
      'Inclure les localités fermées (validiteFin passée) — par défaut seules les localités actives sont renvoyées',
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
