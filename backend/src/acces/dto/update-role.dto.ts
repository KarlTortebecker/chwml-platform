import {
  IsString,
  IsOptional,
  MaxLength,
  IsBoolean,
  IsEnum,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { i18nValidationMessage } from 'nestjs-i18n';
import { TypePerimetre } from '../entities/role.entity';

export class UpdateRoleDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  @MaxLength(200, { message: i18nValidationMessage('validation.maxLength') })
  libelle?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  @MaxLength(500, { message: i18nValidationMessage('validation.maxLength') })
  description?: string;

  @ApiPropertyOptional({ enum: TypePerimetre })
  @IsOptional()
  @IsEnum(TypePerimetre, {
    message: i18nValidationMessage('validation.isEnum'),
  })
  typePerimetre?: TypePerimetre;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean({ message: i18nValidationMessage('validation.isBoolean') })
  masquageChampsSensibles?: boolean;
}
