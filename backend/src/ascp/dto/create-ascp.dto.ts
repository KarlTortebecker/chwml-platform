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
  IsNumber,
  Min,
  Max,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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
  @ApiProperty() @IsNumber() lat: number;
  @ApiProperty() @IsNumber() lng: number;
}

export class AdresseDto {
  @ApiPropertyOptional() @IsOptional() @IsString() region?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() quartierId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() quartierDomicile?: string;

  @ApiPropertyOptional({ type: PointDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => PointDto)
  geolocalisationDomicile?: PointDto; // §9 champ 33
}

export class BackgroundProfessionnelDto {
  @ApiPropertyOptional({ enum: NiveauScolaire })
  @IsOptional()
  @IsEnum(NiveauScolaire)
  niveauScolaire?: NiveauScolaire;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  professionPrincipale?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  lieuTravailPrincipal?: string;

  @ApiPropertyOptional({ type: PointDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => PointDto)
  geolocalisationTravail?: PointDto; // §9 champ 38

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  competencesInformatiques?: string[];
  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  competencesLinguistiques?: string[];
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  langueLocalePrincipale?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  autresLanguesLocales?: string; // §9 champ 42
}

/** §9 section I, champs 19-20 — catégories d'appartenance de l'agent, cumulables. */
export class CategorieAscpDto {
  @ApiProperty({ enum: TypeCategorieAscp })
  @IsEnum(TypeCategorieAscp)
  type: TypeCategorieAscp;
  @ApiPropertyOptional() @IsOptional() @IsDateString() anneeDebut?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() anneeFin?: string;
}

/** §9 section IV, champ 44 — un module de formation validé, avec son année. */
export class ValidationModuleDto {
  @ApiProperty() @IsUUID() moduleFormationId: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1990)
  @Max(2100)
  anneeValidation?: number;
}

/** §9 section IV, champs 43-44 — parcours de formation de l'agent. */
export class ParcoursFormationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1990)
  @Max(2100)
  anneeEnrolement?: number;

  @ApiPropertyOptional({ type: [ValidationModuleDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ValidationModuleDto)
  validations?: ValidationModuleDto[];
}

/** §9 section IV, champs 50-55 — une activité menée (libellé libre, cf. listes CdC côté frontend). */
export class ActiviteDto {
  @ApiProperty({ enum: TypeActivite }) @IsEnum(TypeActivite) type: TypeActivite;
  @ApiProperty() @IsString() libelle: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() periode?: string;
}

/** §9 section V, champs 59-61 — suivi de supervision. */
export class SupervisionDto {
  @ApiPropertyOptional() @IsOptional() @IsString() frequence?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateDerniereSupervision?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() entiteSuperviseuse?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() profilSuperviseur?: string;
}

/** §9 section V, champs 62-68 — motivation financière et contractualisation. */
export class ContratDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  motivationFinanciere?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsNumber() montantMensuel?: number;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() contractualise?: boolean;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  organisationContractuelle?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  debutPriseEnCharge?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() finContrat?: string;
  @ApiPropertyOptional({ enum: TypeContrat })
  @IsOptional()
  @IsEnum(TypeContrat)
  typeContrat?: TypeContrat;
}

/** §9 section V, champ 69 — une difficulté rencontrée (libellé libre, cf. liste CdC côté frontend). */
export class DifficulteRencontreeDto {
  @ApiProperty() @IsString() type: string;
  @ApiPropertyOptional() @IsOptional() @IsString() descriptif?: string;
}

/**
 * §9 section IV, champs 48-49 — un équipement ou un intrant/médicament doté à
 * l'ASCp. `ressourceId` référence le catalogue `Ressource`
 * (GET /referentiels/ressources?categorie=EQUIPEMENT|INTRANT), les deux listes
 * du cahier des charges étant seedées en base.
 */
export class DotationRessourceDto {
  @ApiProperty() @IsUUID() ressourceId: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) quantite?: number;
  @ApiPropertyOptional() @IsOptional() @IsDateString() dateAttribution?: string;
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
  @ApiPropertyOptional() @IsOptional() @IsString() numeroMinfi?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() numeroCNI?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateDelivranceCNI?: string;

  @ApiProperty() @IsString() nomComplet: string;
  @ApiPropertyOptional() @IsOptional() @IsString() prenom?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() petitNomLocal?: string;

  @ApiPropertyOptional() @IsOptional() @IsDateString() dateNaissance?: string;
  @ApiPropertyOptional({ enum: Sexe }) @IsOptional() @IsEnum(Sexe) sexe?: Sexe;
  @ApiPropertyOptional() @IsOptional() @IsString() telephone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() telephoneSecondaire?: string;
  @ApiPropertyOptional() @IsOptional() @IsEmail() email?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() villeNaissance?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() regionNaissance?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() nomMere?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() regionOrigineDuPere?: string;

  @ApiPropertyOptional({ enum: StatutMatrimonial })
  @IsOptional()
  @IsEnum(StatutMatrimonial)
  statutMatrimonial?: StatutMatrimonial;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) nombreEnfants?: number;
  @ApiPropertyOptional({ enum: ConditionPhysique })
  @IsOptional()
  @IsEnum(ConditionPhysique)
  conditionPhysique?: ConditionPhysique;
  @ApiPropertyOptional() @IsOptional() @IsString() photoUrl?: string;

  @ApiPropertyOptional({ enum: StatutASC })
  @IsOptional()
  @IsEnum(StatutASC)
  statutFonctionnel?: StatutASC;
  @ApiPropertyOptional() @IsOptional() @IsDateString() dateEffetStatut?: string;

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
  @IsUUID()
  structureRattachementActuelleId?: string;

  @ApiPropertyOptional({ type: [CategorieAscpDto] })
  @IsOptional()
  @IsArray()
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
  @IsArray()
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
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DifficulteRencontreeDto)
  difficultes?: DifficulteRencontreeDto[];

  @ApiPropertyOptional({
    type: [DotationRessourceDto],
    description: '§9 champs 48-49 — équipements et intrants/médicaments dotés',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DotationRessourceDto)
  dotations?: DotationRessourceDto[];

  @ApiPropertyOptional({
    description: '§9 champ 56 — besoin en renforcement de capacités (Oui/Non)',
  })
  @IsOptional()
  @IsBoolean()
  besoinRenforcement?: boolean;

  @ApiPropertyOptional({
    type: [String],
    description:
      '§9 champ 57 — modules de formation souhaités (ids du référentiel ModuleFormation)',
  })
  @IsOptional()
  @IsArray()
  @IsUUID(undefined, { each: true })
  besoinsRenforcementModuleIds?: string[];

  @ApiPropertyOptional({
    type: [String],
    description:
      '§9 champ 34 — localités couvertes (ids de localités existantes ; la création du référentiel géographique relève de S11)',
  })
  @IsOptional()
  @IsArray()
  @IsUUID(undefined, { each: true })
  zonesInterventionLocaliteIds?: string[];
}
