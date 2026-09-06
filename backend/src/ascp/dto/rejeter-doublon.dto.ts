import { IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class RejeterDoublonDto {
  @ApiPropertyOptional({
    description:
      'Pourquoi ces deux fiches ne sont pas la même personne — tracé pour éviter qu’un autre opérateur reprenne l’examen à zéro.',
  })
  @IsOptional()
  @IsString()
  commentaire?: string;
}
