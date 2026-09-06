import { IsOptional, IsString, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class FusionnerDoublonDto {
  @ApiProperty({
    description:
      'Fiche conservée. L’autre est marquée absorbée, sans suppression physique (§10).',
  })
  @IsUUID()
  conserveId: string;

  @ApiPropertyOptional({ description: 'Note de fusion, tracée pour l’audit' })
  @IsOptional()
  @IsString()
  commentaire?: string;
}
