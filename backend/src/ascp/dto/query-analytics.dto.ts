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
  'commune',
  'aireSante',
] as const;

/** Variables clés de l'indicateur 9 (taux de complétude), spécifications du 14/09/2026. */
export const VARIABLES_COMPLETUDE = [
  'nui',
  'derniereSupervision',
  'gps',
  'anneeEnrolement',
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
  @ApiPropertyOptional({ description: 'Commune (réunion du 09/10/2026)' })
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  commune?: string;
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

  @ApiPropertyOptional({
    description: 'Partenaire (organisation contractuelle), indicateurs 7 et 8',
  })
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  partenaire?: string;

  @ApiPropertyOptional({
    enum: VARIABLES_COMPLETUDE,
    default: 'nui',
    description: "Variable cartographiée pour l'indicateur 9",
  })
  @IsOptional()
  @IsIn(VARIABLES_COMPLETUDE, {
    message: i18nValidationMessage('validation.isEnum'),
  })
  variable?: (typeof VARIABLES_COMPLETUDE)[number] = 'nui';

  @ApiPropertyOptional({
    description: 'Module de formation cartographié (indicateur 10)',
  })
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  module?: string;

  @ApiPropertyOptional({
    description: 'Équipement cartographié (indicateur 12)',
  })
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  equipement?: string;

  @ApiPropertyOptional({
    description: 'Intrant cartographié (indicateur 13)',
  })
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  intrant?: string;

  @ApiPropertyOptional({
    description: 'Maladie cartographiée, activités curatives (indicateur 15)',
  })
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  maladieCurative?: string;

  @ApiPropertyOptional({
    description: 'Maladie cartographiée, activités préventives (indicateur 16)',
  })
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  maladiePreventive?: string;
}
