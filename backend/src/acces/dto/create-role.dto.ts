import {
  IsString,
  IsNotEmpty,
  MaxLength,
  IsEnum,
  IsOptional,
  IsBoolean,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TypePerimetre } from '../entities/role.entity';

export class CreateRoleDto {
  @ApiProperty({
    description: 'Code unique du rôle (ex. SUPERVISEUR_ZONAL)',
    maxLength: 100,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  code: string;

  @ApiProperty({ description: "Libellé affiché dans l'interface" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  libelle: string;

  @ApiProperty({ enum: TypePerimetre })
  @IsEnum(TypePerimetre)
  typePerimetre: TypePerimetre;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  masquageChampsSensibles?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}
