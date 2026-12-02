import {
  IsOptional,
  IsString,
  IsEnum,
  IsIn,
  IsInt,
  IsUUID,
  IsBoolean,
  IsArray,
  IsDateString,
  ArrayMaxSize,
  Matches,
  Min,
  Max,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { i18nValidationMessage } from 'nestjs-i18n';
import {
  StatutASC,
  StatutValidation,
  Sexe,
  StatutMatrimonial,
  ConditionPhysique,
} from '../entities/ascp.entity';
import { NiveauScolaire } from '../entities/background-professionnel.embeddable';
import { TypeCategorieAscp } from '../entities/categorie-ascp.entity';
import { TypeContrat } from '../entities/contrat.entity';

/**
 * Critères de tri exposés. La clé est ce que le frontend envoie ; la colonne
 * SQL correspondante vit dans AscpService (liste blanche : jamais de nom de
 * colonne arbitraire dans un ORDER BY).
 */
export const CRITERES_TRI = [
  'nomComplet',
  'codeAscp',
  'region',
  'departement',
  'district',
  'arrondissement',
  'aireSante',
  'quartier',
  'dateNaissance',
  'age',
  'sexe',
  'statut',
  'niveauScolaire',
  'createdAt',
] as const;

export type CritereTri = (typeof CRITERES_TRI)[number];

/** Nombre maximal de niveaux de tri cumulés (`tri=region:ASC,departement:ASC,…`). */
export const NIVEAUX_TRI_MAX = 4;

const MOTIF_TRI = new RegExp(
  `^(${CRITERES_TRI.join('|')})(:(ASC|DESC))?(,(${CRITERES_TRI.join('|')})(:(ASC|DESC))?){0,${NIVEAUX_TRI_MAX - 1}}$`,
);

/**
 * Liste passée en query string : `a,b`, `a&a=b` ou `a[]=a&a[]=b` donnent tous
 * `['a', 'b']`. Une valeur vide devient `undefined` (filtre non appliqué).
 */
export const versListe = ({
  value,
}: {
  value: unknown;
}): string[] | undefined => {
  if (value == null || value === '') return undefined;
  const brut: unknown[] = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(',')
      : [value];
  // Une valeur qui n'est pas du texte (ex. `region[a]=b`) est renvoyée telle
  // quelle pour que la validation la rejette au lieu de la perdre en silence.
  if (brut.some((v) => typeof v !== 'string')) return brut as string[];
  const liste = (brut as string[]).map((v) => v.trim()).filter((v) => v !== '');
  return liste.length ? liste : undefined;
};

/** `'true'`/`'false'` de la query string -> booléen ; toute autre valeur est laissée à la validation. */
export const versBooleen = ({ value }: { value: unknown }): unknown => {
  if (value === 'true' || value === true) return true;
  if (value === 'false' || value === false) return false;
  if (value === '' || value == null) return undefined;
  return value;
};

/** Filtres géographiques hérités du niveau supérieur : partagés avec les facettes. */
export class FiltresGeoDto {
  @ApiPropertyOptional({
    type: [String],
    description:
      'Région(s) de résidence (adresse_region) — liste séparée par des virgules',
  })
  @IsOptional()
  @Transform(versListe)
  @IsArray({ message: i18nValidationMessage('validation.isArray') })
  @ArrayMaxSize(50)
  @IsString({
    each: true,
    message: i18nValidationMessage('validation.isString'),
  })
  region?: string[];

  @ApiPropertyOptional({ type: [String], description: 'Département(s)' })
  @IsOptional()
  @Transform(versListe)
  @IsArray({ message: i18nValidationMessage('validation.isArray') })
  @ArrayMaxSize(100)
  @IsString({
    each: true,
    message: i18nValidationMessage('validation.isString'),
  })
  departement?: string[];

  @ApiPropertyOptional({ type: [String], description: 'District(s) de santé' })
  @IsOptional()
  @Transform(versListe)
  @IsArray({ message: i18nValidationMessage('validation.isArray') })
  @ArrayMaxSize(100)
  @IsString({
    each: true,
    message: i18nValidationMessage('validation.isString'),
  })
  district?: string[];

  @ApiPropertyOptional({ type: [String], description: 'Arrondissement(s)' })
  @IsOptional()
  @Transform(versListe)
  @IsArray({ message: i18nValidationMessage('validation.isArray') })
  @ArrayMaxSize(100)
  @IsString({
    each: true,
    message: i18nValidationMessage('validation.isString'),
  })
  arrondissement?: string[];

  @ApiPropertyOptional({ type: [String], description: 'Commune(s)' })
  @IsOptional()
  @Transform(versListe)
  @IsArray({ message: i18nValidationMessage('validation.isArray') })
  @ArrayMaxSize(200)
  @IsString({
    each: true,
    message: i18nValidationMessage('validation.isString'),
  })
  commune?: string[];

  @ApiPropertyOptional({ type: [String], description: 'Aire(s) de santé' })
  @IsOptional()
  @Transform(versListe)
  @IsArray({ message: i18nValidationMessage('validation.isArray') })
  @ArrayMaxSize(200)
  @IsString({
    each: true,
    message: i18nValidationMessage('validation.isString'),
  })
  aireSante?: string[];
}

export class QueryAscpDto extends FiltresGeoDto {
  @ApiPropertyOptional({
    description: 'Recherche sur nom complet, prénom ou code ASCp',
  })
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  search?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID(undefined, { message: i18nValidationMessage('validation.isUuid') })
  structureRattachementActuelleId?: string;

  @ApiPropertyOptional({ enum: StatutASC, isArray: true })
  @IsOptional()
  @Transform(versListe)
  @IsArray({ message: i18nValidationMessage('validation.isArray') })
  @IsEnum(StatutASC, {
    each: true,
    message: i18nValidationMessage('validation.isEnum'),
  })
  statut?: StatutASC[];

  @ApiPropertyOptional({
    enum: StatutValidation,
    isArray: true,
    description: 'Avancement dans la chaîne de validation',
  })
  @IsOptional()
  @Transform(versListe)
  @IsArray({ message: i18nValidationMessage('validation.isArray') })
  @IsEnum(StatutValidation, {
    each: true,
    message: i18nValidationMessage('validation.isEnum'),
  })
  statutValidation?: StatutValidation[];

  @ApiPropertyOptional({ enum: Sexe, isArray: true })
  @IsOptional()
  @Transform(versListe)
  @IsArray({ message: i18nValidationMessage('validation.isArray') })
  @IsEnum(Sexe, {
    each: true,
    message: i18nValidationMessage('validation.isEnum'),
  })
  sexe?: Sexe[];

  @ApiPropertyOptional({ description: 'Âge minimum (années), inclus' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: i18nValidationMessage('validation.isInt') })
  @Min(0, { message: i18nValidationMessage('validation.min') })
  ageMin?: number;

  @ApiPropertyOptional({ description: 'Âge maximum (années), inclus' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: i18nValidationMessage('validation.isInt') })
  @Max(150, { message: i18nValidationMessage('validation.max') })
  ageMax?: number;

  @ApiPropertyOptional({ enum: NiveauScolaire, isArray: true })
  @IsOptional()
  @Transform(versListe)
  @IsArray({ message: i18nValidationMessage('validation.isArray') })
  @IsEnum(NiveauScolaire, {
    each: true,
    message: i18nValidationMessage('validation.isEnum'),
  })
  niveauScolaire?: NiveauScolaire[];

  @ApiPropertyOptional({ enum: StatutMatrimonial, isArray: true })
  @IsOptional()
  @Transform(versListe)
  @IsArray({ message: i18nValidationMessage('validation.isArray') })
  @IsEnum(StatutMatrimonial, {
    each: true,
    message: i18nValidationMessage('validation.isEnum'),
  })
  statutMatrimonial?: StatutMatrimonial[];

  @ApiPropertyOptional({ enum: ConditionPhysique, isArray: true })
  @IsOptional()
  @Transform(versListe)
  @IsArray({ message: i18nValidationMessage('validation.isArray') })
  @IsEnum(ConditionPhysique, {
    each: true,
    message: i18nValidationMessage('validation.isEnum'),
  })
  conditionPhysique?: ConditionPhysique[];

  @ApiPropertyOptional({
    enum: TypeCategorieAscp,
    isArray: true,
    description:
      'Au moins une des catégories (un ASCp peut en cumuler plusieurs)',
  })
  @IsOptional()
  @Transform(versListe)
  @IsArray({ message: i18nValidationMessage('validation.isArray') })
  @IsEnum(TypeCategorieAscp, {
    each: true,
    message: i18nValidationMessage('validation.isEnum'),
  })
  categorie?: TypeCategorieAscp[];

  @ApiPropertyOptional({
    description: 'true : ASCp contractualisé ; false : aucun contrat actif',
  })
  @IsOptional()
  @Transform(versBooleen)
  @IsBoolean({ message: i18nValidationMessage('validation.isBoolean') })
  contractualise?: boolean;

  @ApiPropertyOptional({ enum: TypeContrat, isArray: true })
  @IsOptional()
  @Transform(versListe)
  @IsArray({ message: i18nValidationMessage('validation.isArray') })
  @IsEnum(TypeContrat, {
    each: true,
    message: i18nValidationMessage('validation.isEnum'),
  })
  typeContrat?: TypeContrat[];

  @ApiPropertyOptional({
    description: 'Besoin de renforcement de capacités déclaré',
  })
  @IsOptional()
  @Transform(versBooleen)
  @IsBoolean({ message: i18nValidationMessage('validation.isBoolean') })
  besoinRenforcement?: boolean;

  @ApiPropertyOptional({
    description:
      "true : fiches en attente d'une étape de validation depuis plus de 10 jours ouvrables",
  })
  @IsOptional()
  @Transform(versBooleen)
  @IsBoolean({ message: i18nValidationMessage('validation.isBoolean') })
  enRetard?: boolean;

  @ApiPropertyOptional({
    description: 'true : fiche validée ; false : brouillon',
  })
  @IsOptional()
  @Transform(versBooleen)
  @IsBoolean({ message: i18nValidationMessage('validation.isBoolean') })
  valide?: boolean;

  @ApiPropertyOptional({
    description: 'Enregistrés à partir de cette date (incluse), AAAA-MM-JJ',
  })
  @IsOptional()
  @IsDateString(
    {},
    { message: i18nValidationMessage('validation.isDateString') },
  )
  createdFrom?: string;

  @ApiPropertyOptional({
    description: "Enregistrés jusqu'à cette date (incluse), AAAA-MM-JJ",
  })
  @IsOptional()
  @IsDateString(
    {},
    { message: i18nValidationMessage('validation.isDateString') },
  )
  createdTo?: string;

  @ApiPropertyOptional({
    description:
      'Tri multi-niveaux, du plus prioritaire au moins prioritaire : `region:ASC,departement:ASC,nomComplet:DESC`. ' +
      `Critères : ${CRITERES_TRI.join(', ')} (${NIVEAUX_TRI_MAX} niveaux maximum). Prime sur sortBy/sortOrder.`,
  })
  @IsOptional()
  @Matches(MOTIF_TRI, { message: i18nValidationMessage('validation.isEnum') })
  tri?: string;

  @ApiPropertyOptional({
    description: 'Colonne de tri simple (voir `tri` pour un tri multi-niveaux)',
    enum: CRITERES_TRI,
  })
  @IsOptional()
  @IsIn(CRITERES_TRI, {
    message: i18nValidationMessage('validation.isEnum'),
  })
  sortBy?: CritereTri;

  @ApiPropertyOptional({ description: 'Ordre de tri', enum: ['ASC', 'DESC'] })
  @IsOptional()
  @IsIn(['ASC', 'DESC'], {
    message: i18nValidationMessage('validation.isEnum'),
  })
  sortOrder?: 'ASC' | 'DESC';

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: i18nValidationMessage('validation.isInt') })
  @Min(1, { message: i18nValidationMessage('validation.min') })
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: i18nValidationMessage('validation.isInt') })
  @Min(1, { message: i18nValidationMessage('validation.min') })
  @Max(500, { message: i18nValidationMessage('validation.max') })
  limit?: number = 20;
}
