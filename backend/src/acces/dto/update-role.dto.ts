import {
  IsString,
  IsOptional,
  MaxLength,
  IsBoolean,
  IsEnum,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { TypePerimetre } from '../entities/role.entity';

export class UpdateRoleDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  libelle?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ enum: TypePerimetre })
  @IsOptional()
  @IsEnum(TypePerimetre)
  typePerimetre?: TypePerimetre;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  masquageChampsSensibles?: boolean;
}
