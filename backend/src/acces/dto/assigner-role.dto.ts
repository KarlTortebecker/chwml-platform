import { IsUUID, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { i18nValidationMessage } from 'nestjs-i18n';

export class AssignerRoleDto {
  @ApiProperty()
  @IsUUID(undefined, { message: i18nValidationMessage('validation.isUuid') })
  userId: string;

  @ApiProperty()
  @IsUUID(undefined, { message: i18nValidationMessage('validation.isUuid') })
  roleId: string;

  @ApiPropertyOptional({
    description:
      'Localite du périmètre (région/district/aire de santé/FOSA selon le rôle)',
  })
  @IsOptional()
  @IsUUID(undefined, { message: i18nValidationMessage('validation.isUuid') })
  perimetreLocaliteId?: string;

  @ApiPropertyOptional({
    description:
      'Accord de partage cadrant le périmètre pour un rôle PARTENAIRE_TECHNIQUE',
  })
  @IsOptional()
  @IsUUID(undefined, { message: i18nValidationMessage('validation.isUuid') })
  accordPartageId?: string;
}
