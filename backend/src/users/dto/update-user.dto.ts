import { IsEmail, IsString, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { i18nValidationMessage } from 'nestjs-i18n';
import { EmailNormalise } from '../../common/email';

export class UpdateUserDto {
  @ApiPropertyOptional()
  @IsOptional()
  @EmailNormalise()
  @IsEmail({}, { message: i18nValidationMessage('validation.isEmail') })
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  nom?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  prenom?: string;
}
