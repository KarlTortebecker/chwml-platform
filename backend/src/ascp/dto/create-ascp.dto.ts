import {
  IsString,
  IsOptional,
  IsEnum,
  IsInt,
  IsEmail,
  IsDateString,
  IsUUID,
  IsArray,
  Min,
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

export class AdresseDto {
  @ApiPropertyOptional() @IsOptional() @IsString() region?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() quartierId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() quartierDomicile?: string;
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
}

/**
 * DTO de création couvrant les champs propres à l'agrégat Ascp (§9 sections
 * I, II partielle et III). Les collections liées (catégories, formation,
 * activités, supervision, contrat…) ont leurs propres endpoints à venir —
 * hors périmètre de ce lot « modèles pour la BD ».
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
}
