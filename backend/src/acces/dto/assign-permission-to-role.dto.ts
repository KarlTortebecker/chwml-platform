import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AssignPermissionToRoleDto {
  @ApiProperty({ description: 'UUID de la permission à attacher au rôle' })
  @IsUUID()
  permissionId: string;
}
