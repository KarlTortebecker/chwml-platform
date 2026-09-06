import { IsInt, IsNumber, IsOptional, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class DetecterDoublonsDto {
  @ApiPropertyOptional({
    default: 0.5,
    description:
      'Score minimal pour retenir une paire. Plus bas = plus de candidats à examiner, et plus de faux positifs.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.1)
  @Max(1)
  seuil?: number;

  @ApiPropertyOptional({
    default: 500,
    description:
      'Nombre maximal de paires enregistrées par passage — évite de noyer la file de traitement au premier balayage.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5000)
  limite?: number;
}
