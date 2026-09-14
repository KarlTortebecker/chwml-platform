import { IsOptional, IsString, IsIn, IsEnum } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { i18nValidationMessage } from 'nestjs-i18n';
import { TypeContrat } from '../entities/contrat.entity';
import { TypeCategorieAscp } from '../entities/categorie-ascp.entity';

const NIVEAUX_GEO = [
  'region',
  'departement',
  'district',
  'arrondissement',
  'aireSante',
] as const;

/**
 * Filtres partagés par les 6 indicateurs du tableau de bord analytique
 * (S17, spécifications reçues le 2026-09-14). Un seul endpoint agrège tout :
 * le frontend n'a qu'un fetch à refaire quand un filtre change, comme
 * `AscpService.stats()` déjà en place.
 */
export class QueryAnalyticsDto {
  @ApiPropertyOptional({
    description:
      'Niveau géographique utilisé comme axe des indicateurs 1, 2 et 6 (remplace la carte : pas de fond de carte Cameroun disponible)',
    enum: NIVEAUX_GEO,
    default: 'region',
  })
  @IsOptional()
  @IsIn(NIVEAUX_GEO, { message: i18nValidationMessage('validation.isEnum') })
  niveauGeo?: (typeof NIVEAUX_GEO)[number] = 'region';

  // Filtres géo exacts, appliqués aux 6 indicateurs (§ "Filtres" de la
  // spec) — un seul est généralement renseigné à la fois, du plus large
  // (region) au plus précis (aireSante), pour permettre un « drill-down ».
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  region?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  departement?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  district?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  arrondissement?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  aireSante?: string;

  @ApiPropertyOptional({
    description: "Période de l'indicateur 1 (nouveaux enregistrements)",
    enum: ['mois', 'trimestre', 'annee'],
    default: 'mois',
  })
  @IsOptional()
  @IsIn(['mois', 'trimestre', 'annee'], {
    message: i18nValidationMessage('validation.isEnum'),
  })
  periode?: 'mois' | 'trimestre' | 'annee' = 'mois';

  @ApiPropertyOptional({ enum: TypeContrat, description: 'Indicateur 6' })
  @IsOptional()
  @IsEnum(TypeContrat, { message: i18nValidationMessage('validation.isEnum') })
  typeContrat?: TypeContrat;

  @ApiPropertyOptional({
    enum: TypeCategorieAscp,
    description: 'Indicateurs 3, 4, 6',
  })
  @IsOptional()
  @IsEnum(TypeCategorieAscp, {
    message: i18nValidationMessage('validation.isEnum'),
  })
  categorie?: TypeCategorieAscp;
}
