import {
  IsString, IsOptional, IsEnum, IsBoolean, IsInt, IsEmail,
  IsDateString, Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Sexe, StatutVie, StatutActivite, NiveauEtude, TypePiece } from '../entities/agent.entity';

export class CreateAgentDto {
  @ApiPropertyOptional() @IsOptional() @IsString() codeAscpNational?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() codeAscpRegional?: string;

  @ApiProperty() @IsString() nom: string;
  @ApiProperty() @IsString() prenom: string;

  @ApiPropertyOptional() @IsOptional() @IsDateString() dateNaissance?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() lieuNaissance?: string;
  @ApiPropertyOptional() @IsOptional() @IsEnum(Sexe) sexe?: Sexe;
  @ApiPropertyOptional({ enum: StatutVie }) @IsOptional() @IsEnum(StatutVie) statutVie?: StatutVie;
  @ApiPropertyOptional({ enum: TypePiece }) @IsOptional() @IsEnum(TypePiece) typePieceIdentite?: TypePiece;
  @ApiPropertyOptional() @IsOptional() @IsString() numeroPieceIdentite?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() telephone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() telephoneAlternatif?: string;
  @ApiPropertyOptional() @IsOptional() @IsEmail() email?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() regionCode?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() region?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() departementCode?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() departement?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() arrondissementCode?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() arrondissement?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() aireDeServiceCode?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() aireDeService?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() zoneDeResponsabilite?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() localiteResidence?: string;
  @ApiPropertyOptional() @IsOptional() latitude?: number;
  @ApiPropertyOptional() @IsOptional() longitude?: number;

  @ApiPropertyOptional({ enum: NiveauEtude }) @IsOptional() @IsEnum(NiveauEtude) niveauEtude?: NiveauEtude;
  @ApiPropertyOptional() @IsOptional() @IsString() specialiteFormation?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() dateFormationInitiale?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() structureFormation?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() dateDerniereFormation?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() themeDerniereFormation?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() formeEnSMNT?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() formeEnNutrition?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() formeEnPaludisme?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() formeEnVIH?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() formeEnPF?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() formeEnHygiene?: boolean;

  @ApiPropertyOptional({ enum: StatutActivite }) @IsOptional() @IsEnum(StatutActivite) statutActivite?: StatutActivite;
  @ApiPropertyOptional() @IsOptional() @IsDateString() dateDebutService?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() dateFinService?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() motifInactivite?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() structureRattachement?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() codeStructureRattachement?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() superviseurNom?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() superviseurTelephone?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() salarie?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() montantMensuel?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() sourcefinancement?: string;

  @ApiPropertyOptional() @IsOptional() @IsBoolean() possedeSmartphone?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() imei?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() applicationMobile?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() possedeKitASBC?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() contenuKit?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() dateDerniereVisite?: string;

  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) nombreMenagesEnregistres?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) nombreVisitesDomicile?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) nombreReferencesFaites?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) nombreSedancesCSC?: number;

  @ApiPropertyOptional() @IsOptional() @IsString() sourceEnregistrement?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() commentaires?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() dhis2Uid?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() openImisId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() issFosaid?: string;
}
