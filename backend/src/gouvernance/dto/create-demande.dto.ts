import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  IsDateString,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EntiteCible } from '../entities/demande-modification.entity';

/**
 * Soumission directe d'une demande de modification, au niveau d'un attribut
 * (§10 — Workflow : « soumettre… une demande de modification pour l'un des
 * attributs associés à un type d'entité donné »).
 *
 * `attribut` est un chemin de propriété scalaire de l'entité cible, tel que
 * TypeORM le connaît : `nomComplet`, `adresse.region`,
 * `backgroundProfessionnel.niveauScolaire`. Les collections (catégories,
 * activités, dotations…) et les géométries PostGIS ne sont pas gérées par ce
 * workflow — voir DemandesModificationService.
 *
 * Les valeurs transitent en texte : elles sont reconverties vers le type réel
 * de la colonne au moment de l'approbation, à partir des métadonnées TypeORM.
 */
export class CreateDemandeDto {
  @ApiProperty({ enum: EntiteCible })
  @IsEnum(EntiteCible)
  entiteType: EntiteCible;

  @ApiProperty()
  @IsUUID()
  entiteId: string;

  @ApiProperty({ example: 'adresse.region' })
  @IsString()
  attribut: string;

  @ApiPropertyOptional({
    description: 'Valeur avant modification (informative)',
  })
  @IsOptional()
  @IsString()
  ancienneValeur?: string;

  @ApiProperty({
    description:
      'Valeur demandée. Chaîne vide = demande de remise à vide (colonne nullable).',
  })
  @IsString()
  nouvelleValeur: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  motif?: string;

  @ApiPropertyOptional({
    description: 'Date de prise d’effet souhaitée (§10 — validité temporelle)',
  })
  @IsOptional()
  @IsDateString()
  dateValiditeTemporelle?: string;
}
