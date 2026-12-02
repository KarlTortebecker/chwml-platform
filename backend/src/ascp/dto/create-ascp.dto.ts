import {
  IsString,
  IsOptional,
  IsEnum,
  IsInt,
  IsEmail,
  IsDateString,
  IsUUID,
  IsArray,
  IsBoolean,
  IsObject,
  IsNumber,
  Min,
  Max,
  ValidateNested,
  MaxLength,
  Matches,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { i18nValidationMessage } from 'nestjs-i18n';
import {
  Sexe,
  StatutMatrimonial,
  ConditionPhysique,
  StatutASC,
} from '../entities/ascp.entity';
import { NiveauScolaire } from '../entities/background-professionnel.embeddable';
import { TypeCategorieAscp } from '../entities/categorie-ascp.entity';
import { TypeActivite } from '../entities/activite.entity';
import { TypeContrat } from '../entities/contrat.entity';

export class PointDto {
  @ApiProperty()
  @IsNumber({}, { message: i18nValidationMessage('validation.isNumber') })
  lat: number;
  @ApiProperty()
  @IsNumber({}, { message: i18nValidationMessage('validation.isNumber') })
  lng: number;
}

export class AdresseDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  region?: string; // §9 champ 22
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  departement?: string; // §9 champ 23
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  district?: string; // §9 champ 24
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  arrondissement?: string; // §9 champ 25
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  commune?: string; // réunion du 09/10/2026
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  aireSante?: string; // §9 champ 26
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID(undefined, { message: i18nValidationMessage('validation.isUuid') })
  quartierId?: string; // §9 champ 27
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  quartierDomicile?: string;

  @ApiPropertyOptional({ type: PointDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => PointDto)
  geolocalisationDomicile?: PointDto; // §9 champ 33
}

export class BackgroundProfessionnelDto {
  @ApiPropertyOptional({ enum: NiveauScolaire })
  @IsOptional()
  @IsEnum(NiveauScolaire, {
    message: i18nValidationMessage('validation.isEnum'),
  })
  niveauScolaire?: NiveauScolaire;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  professionPrincipale?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  lieuTravailPrincipal?: string;

  @ApiPropertyOptional({ type: PointDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => PointDto)
  geolocalisationTravail?: PointDto; // §9 champ 38

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray({ message: i18nValidationMessage('validation.isArray') })
  @IsString({
    each: true,
    message: i18nValidationMessage('validation.isString'),
  })
  competencesInformatiques?: string[];
  @ApiPropertyOptional()
  @IsOptional()
  @IsArray({ message: i18nValidationMessage('validation.isArray') })
  @IsString({
    each: true,
    message: i18nValidationMessage('validation.isString'),
  })
  competencesLinguistiques?: string[];
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  langueLocalePrincipale?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  autresLanguesLocales?: string; // §9 champ 42
}

/** §9 section I, champs 19-20 — catégories d'appartenance de l'agent, cumulables. */
export class CategorieAscpDto {
  @ApiProperty({ enum: TypeCategorieAscp })
  @IsEnum(TypeCategorieAscp, {
    message: i18nValidationMessage('validation.isEnum'),
  })
  type: TypeCategorieAscp;
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString(
    {},
    { message: i18nValidationMessage('validation.isDateString') },
  )
  anneeDebut?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString(
    {},
    { message: i18nValidationMessage('validation.isDateString') },
  )
  anneeFin?: string;
  @ApiPropertyOptional({ description: 'Précision de la catégorie « Autre »' })
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  @MaxLength(200, { message: i18nValidationMessage('validation.maxLength') })
  precisionAutre?: string;
}

/** §9 section IV, champ 44 — un module de formation validé, avec son année. */
export class ValidationModuleDto {
  @ApiProperty()
  @IsUUID(undefined, { message: i18nValidationMessage('validation.isUuid') })
  moduleFormationId: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt({ message: i18nValidationMessage('validation.isInt') })
  @Min(1990, { message: i18nValidationMessage('validation.min') })
  @Max(2100, { message: i18nValidationMessage('validation.max') })
  anneeValidation?: number;
}

/** §9 section IV, champs 43-44 — parcours de formation de l'agent. */
export class ParcoursFormationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt({ message: i18nValidationMessage('validation.isInt') })
  @Min(1990, { message: i18nValidationMessage('validation.min') })
  @Max(2100, { message: i18nValidationMessage('validation.max') })
  anneeEnrolement?: number;

  @ApiPropertyOptional({ type: [ValidationModuleDto] })
  @IsOptional()
  @IsArray({ message: i18nValidationMessage('validation.isArray') })
  @ValidateNested({ each: true })
  @Type(() => ValidationModuleDto)
  validations?: ValidationModuleDto[];
}

/** §9 section IV, champs 50-55 — une activité menée (libellé libre, cf. listes CdC côté frontend). */
export class ActiviteDto {
  @ApiProperty({ enum: TypeActivite })
  @IsEnum(TypeActivite, { message: i18nValidationMessage('validation.isEnum') })
  type: TypeActivite;
  @ApiProperty()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  libelle: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString(
    {},
    { message: i18nValidationMessage('validation.isDateString') },
  )
  periode?: string;
}

/** §9 section V, champs 59-61 — suivi de supervision. */
export class SupervisionDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  frequence?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString(
    {},
    { message: i18nValidationMessage('validation.isDateString') },
  )
  dateDerniereSupervision?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  entiteSuperviseuse?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  profilSuperviseur?: string;
}

/** §9 section V, champs 62-68 — motivation financière et contractualisation. */
export class ContratDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean({ message: i18nValidationMessage('validation.isBoolean') })
  motivationFinanciere?: boolean;
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber({}, { message: i18nValidationMessage('validation.isNumber') })
  montantMensuel?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean({ message: i18nValidationMessage('validation.isBoolean') })
  contractualise?: boolean;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  organisationContractuelle?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  organisationAutrePrecision?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString(
    {},
    { message: i18nValidationMessage('validation.isDateString') },
  )
  debutPriseEnCharge?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString(
    {},
    { message: i18nValidationMessage('validation.isDateString') },
  )
  finContrat?: string;
  @ApiPropertyOptional({ enum: TypeContrat })
  @IsOptional()
  @IsEnum(TypeContrat, { message: i18nValidationMessage('validation.isEnum') })
  typeContrat?: TypeContrat;
}

/** §9 section V, champ 69 — une difficulté rencontrée (libellé libre, cf. liste CdC côté frontend). */
export class DifficulteRencontreeDto {
  @ApiProperty()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  type: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  descriptif?: string;
}

/**
 * §9 section IV, champs 48-49 — un équipement ou un intrant/médicament doté à
 * l'ASCp. `ressourceId` référence le catalogue `Ressource`
 * (GET /referentiels/ressources?categorie=EQUIPEMENT|INTRANT), les deux listes
 * du cahier des charges étant seedées en base.
 */
export class DotationRessourceDto {
  @ApiProperty()
  @IsUUID(undefined, { message: i18nValidationMessage('validation.isUuid') })
  ressourceId: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt({ message: i18nValidationMessage('validation.isInt') })
  @Min(0, { message: i18nValidationMessage('validation.min') })
  quantite?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString(
    {},
    { message: i18nValidationMessage('validation.isDateString') },
  )
  dateAttribution?: string;
}

/**
 * DTO de création couvrant l'agrégat Ascp et ses collections liées — §9
 * sections I à V du cahier des charges (formulaire de saisie complète, S9).
 *
 * Restent hors périmètre, bloqués sur le référentiel géographique (S11) et
 * la synchronisation MFL (S16) faute de données réelles à sélectionner :
 * département/district/arrondissement/aire de santé, FOSA de rattachement
 * (structureRattachementActuelleId reste utilisable si l'appelant connaît
 * déjà un id).
 *
 * Complété depuis : dotations en équipements/intrants (§9 champs 48-49),
 * besoins en renforcement de capacités (§9 champs 56-57) et zone
 * d'intervention (§9 champ 34, par référence à des localités existantes — ce
 * DTO ne crée aucune localité, le CRUD géographique relevant de S11).
 */
export class CreateAscpDto {
  @ApiPropertyOptional({
    description:
      'Identifiant de création généré par le client (UUID) : rend le POST idempotent lors d’une resynchronisation hors ligne',
  })
  @IsOptional()
  @IsUUID(undefined, { message: i18nValidationMessage('validation.isUuid') })
  clientRef?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  numeroMinfi?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  numeroCNI?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString(
    {},
    { message: i18nValidationMessage('validation.isDateString') },
  )
  dateDelivranceCNI?: string;

  @ApiProperty()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  nomComplet: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  prenom?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  petitNomLocal?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString(
    {},
    { message: i18nValidationMessage('validation.isDateString') },
  )
  dateNaissance?: string;
  @ApiPropertyOptional({ enum: Sexe })
  @IsOptional()
  @IsEnum(Sexe, { message: i18nValidationMessage('validation.isEnum') })
  sexe?: Sexe;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  telephone?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  telephoneSecondaire?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail({}, { message: i18nValidationMessage('validation.isEmail') })
  email?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  villeNaissance?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  regionNaissance?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  nomMere?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  regionOrigineDuPere?: string;

  @ApiPropertyOptional({ enum: StatutMatrimonial })
  @IsOptional()
  @IsEnum(StatutMatrimonial, {
    message: i18nValidationMessage('validation.isEnum'),
  })
  statutMatrimonial?: StatutMatrimonial;
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt({ message: i18nValidationMessage('validation.isInt') })
  @Min(0, { message: i18nValidationMessage('validation.min') })
  nombreEnfants?: number;
  @ApiPropertyOptional({ enum: ConditionPhysique })
  @IsOptional()
  @IsEnum(ConditionPhysique, {
    message: i18nValidationMessage('validation.isEnum'),
  })
  conditionPhysique?: ConditionPhysique;
  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^\/uploads\/ascp-photos\/[0-9a-f-]{36}\.(jpe?g|png|webp)$/i)
  @IsString({ message: i18nValidationMessage('validation.isString') })
  photoUrl?: string;

  @ApiPropertyOptional({ enum: StatutASC })
  @IsOptional()
  @IsEnum(StatutASC, { message: i18nValidationMessage('validation.isEnum') })
  statutFonctionnel?: StatutASC;
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString(
    {},
    { message: i18nValidationMessage('validation.isDateString') },
  )
  dateEffetStatut?: string;

  @ApiPropertyOptional({ type: AdresseDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => AdresseDto)
  adresse?: AdresseDto;

  @ApiPropertyOptional({ type: BackgroundProfessionnelDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => BackgroundProfessionnelDto)
  backgroundProfessionnel?: BackgroundProfessionnelDto;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID(undefined, { message: i18nValidationMessage('validation.isUuid') })
  structureRattachementActuelleId?: string;

  @ApiPropertyOptional({ type: [CategorieAscpDto] })
  @IsOptional()
  @IsArray({ message: i18nValidationMessage('validation.isArray') })
  @ValidateNested({ each: true })
  @Type(() => CategorieAscpDto)
  categories?: CategorieAscpDto[];

  @ApiPropertyOptional({ type: ParcoursFormationDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => ParcoursFormationDto)
  parcoursFormation?: ParcoursFormationDto;

  @ApiPropertyOptional({ type: [ActiviteDto] })
  @IsOptional()
  @IsArray({ message: i18nValidationMessage('validation.isArray') })
  @ValidateNested({ each: true })
  @Type(() => ActiviteDto)
  activites?: ActiviteDto[];

  @ApiPropertyOptional({ type: SupervisionDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => SupervisionDto)
  supervision?: SupervisionDto;

  @ApiPropertyOptional({ type: ContratDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => ContratDto)
  contrat?: ContratDto;

  @ApiPropertyOptional({ type: [DifficulteRencontreeDto] })
  @IsOptional()
  @IsArray({ message: i18nValidationMessage('validation.isArray') })
  @ValidateNested({ each: true })
  @Type(() => DifficulteRencontreeDto)
  difficultes?: DifficulteRencontreeDto[];

  @ApiPropertyOptional({
    type: [DotationRessourceDto],
    description: '§9 champs 48-49 — équipements et intrants/médicaments dotés',
  })
  @IsOptional()
  @IsArray({ message: i18nValidationMessage('validation.isArray') })
  @ValidateNested({ each: true })
  @Type(() => DotationRessourceDto)
  dotations?: DotationRessourceDto[];

  @ApiPropertyOptional({
    description: '§9 champ 56 — besoin en renforcement de capacités (Oui/Non)',
  })
  @IsOptional()
  @IsBoolean({ message: i18nValidationMessage('validation.isBoolean') })
  besoinRenforcement?: boolean;

  @ApiPropertyOptional({
    type: [String],
    description:
      '§9 champ 57 — modules de formation souhaités (ids du référentiel ModuleFormation)',
  })
  @IsOptional()
  @IsArray({ message: i18nValidationMessage('validation.isArray') })
  @IsUUID(undefined, {
    each: true,
    message: i18nValidationMessage('validation.isUuid'),
  })
  besoinsRenforcementModuleIds?: string[];

  @ApiPropertyOptional({
    type: [String],
    description:
      '§9 champ 34 — localités couvertes (ids de localités existantes ; la création du référentiel géographique relève de S11)',
  })
  @IsOptional()
  @IsArray({ message: i18nValidationMessage('validation.isArray') })
  @IsUUID(undefined, {
    each: true,
    message: i18nValidationMessage('validation.isUuid'),
  })
  zonesInterventionLocaliteIds?: string[];

  @ApiPropertyOptional({
    description:
      'Valeurs des champs ajoutés au formulaire (clé du champ → valeur) ; validées contre la définition en vigueur',
  })
  @IsOptional()
  @IsObject({ message: i18nValidationMessage('validation.isObject') })
  champsPersonnalises?: Record<string, unknown>;
}
