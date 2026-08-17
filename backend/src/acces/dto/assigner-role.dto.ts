import { IsUUID, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AssignerRoleDto {
  @ApiProperty() @IsUUID() userId: string;
  @ApiProperty() @IsUUID() roleId: string;

  @ApiPropertyOptional({
    description:
      'Localite du périmètre (région/district/aire de santé/FOSA selon le rôle)',
  })
  @IsOptional()
  @IsUUID()
  perimetreLocaliteId?: string;

  @ApiPropertyOptional({
    description:
      'Accord de partage cadrant le périmètre pour un rôle PARTENAIRE_TECHNIQUE',
  })
  @IsOptional()
  @IsUUID()
  accordPartageId?: string;
}
