import {
  IsString,
  IsNotEmpty,
  MaxLength,
  IsEnum,
  IsOptional,
  IsBoolean,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { i18nValidationMessage } from 'nestjs-i18n';
import { TypePerimetre } from '../entities/role.entity';

export class CreateRoleDto {
  @ApiProperty({
    description: 'Code unique du rôle (ex. SUPERVISEUR_ZONAL)',
    maxLength: 100,
  })
  @IsString({ message: i18nValidationMessage('validation.isString') })
  @IsNotEmpty({ message: i18nValidationMessage('validation.isNotEmpty') })
  @MaxLength(100, { message: i18nValidationMessage('validation.maxLength') })
  code: string;

  @ApiProperty({ description: "Libellé affiché dans l'interface" })
  @IsString({ message: i18nValidationMessage('validation.isString') })
  @IsNotEmpty({ message: i18nValidationMessage('validation.isNotEmpty') })
  @MaxLength(200, { message: i18nValidationMessage('validation.maxLength') })
  libelle: string;

  @ApiProperty({ enum: TypePerimetre })
  @IsEnum(TypePerimetre, {
    message: i18nValidationMessage('validation.isEnum'),
  })
  typePerimetre: TypePerimetre;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean({ message: i18nValidationMessage('validation.isBoolean') })
  masquageChampsSensibles?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  @MaxLength(500, { message: i18nValidationMessage('validation.maxLength') })
  description?: string;
}
