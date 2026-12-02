import { IsEmail, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { i18nValidationMessage } from 'nestjs-i18n';
import { EmailNormalise } from '../../common/email';

export class LoginDto {
  @ApiProperty({ example: 'karlin@sntpartners.cm' })
  @EmailNormalise()
  @IsEmail({}, { message: i18nValidationMessage('validation.isEmail') })
  email: string;

  @ApiProperty()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  password: string;

  @ApiProperty({
    required: false,
    description:
      'Code du second facteur, quand la double authentification en exige un',
  })
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  @MaxLength(12)
  code?: string;
}
