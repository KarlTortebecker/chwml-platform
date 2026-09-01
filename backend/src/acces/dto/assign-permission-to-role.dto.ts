import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { i18nValidationMessage } from 'nestjs-i18n';

export class AssignPermissionToRoleDto {
  @ApiProperty({ description: 'UUID de la permission à attacher au rôle' })
  @IsUUID(undefined, { message: i18nValidationMessage('validation.isUuid') })
  permissionId: string;
}
