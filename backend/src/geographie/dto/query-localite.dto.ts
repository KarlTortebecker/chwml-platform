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
import { i18nValidationMessage } from 'nestjs-i18n';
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
  @IsEnum(TypeLocalite, { message: i18nValidationMessage('validation.isEnum') })
  type?: TypeLocalite;

  @ApiPropertyOptional({
    description: 'Filtrer sur les enfants directs de cette localité',
  })
  @IsOptional()
  @IsUUID(undefined, { message: i18nValidationMessage('validation.isUuid') })
  parentId?: string;

  @ApiPropertyOptional({
    description: 'Recherche sur le nom ou le code source',
  })
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  search?: string;

  @ApiPropertyOptional({
    default: false,
    description:
      'Inclure les localités fermées (validiteFin passée) — par défaut seules les localités actives sont renvoyées',
  })
  @IsOptional()
  @Transform(versBooleen)
  @IsBoolean({ message: i18nValidationMessage('validation.isBoolean') })
  inclureInactives?: boolean = false;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: i18nValidationMessage('validation.isInt') })
  @Min(1, { message: i18nValidationMessage('validation.min') })
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: i18nValidationMessage('validation.isInt') })
  @Min(1, { message: i18nValidationMessage('validation.min') })
  @Max(500, { message: i18nValidationMessage('validation.max') })
  limit?: number = 20;
}
