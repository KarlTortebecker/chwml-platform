import {
  IsEmail,
  IsString,
  MinLength,
  IsUUID,
  IsOptional,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateUserDto {
  @ApiProperty({ example: 'karlin@sntpartners.cm' })
  @IsEmail()
  email: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8)
  password: string;

  @ApiProperty({ example: 'TCHOUMI' })
  @IsString()
  nom: string;

  @ApiProperty({ example: 'Karlin' })
  @IsString()
  prenom: string;

  // Affectation de rôle initiale optionnelle, en une seule requête. Le
  // compte est de toute façon utilisable sans rôle (accès minimal, menu
  // vide) — les rôles s'ajoutent/se révoquent ensuite via
  // POST/DELETE /acces/affectations.
  @ApiPropertyOptional({
    description: 'Rôle à affecter immédiatement au compte créé',
  })
  @IsOptional()
  @IsUUID()
  roleId?: string;

  @ApiPropertyOptional() @IsOptional() @IsUUID() perimetreLocaliteId?: string;
}
