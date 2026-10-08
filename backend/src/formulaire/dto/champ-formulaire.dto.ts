import {
  ApiProperty,
  ApiPropertyOptional,
  OmitType,
  PartialType,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { SectionFormulaire, TypeChamp } from '../champs-personnalises';

export class OptionChampDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  valeur: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  libelle: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(150)
  libelleEn?: string;

  /** Choisir cette valeur exige un texte de précision (« Autres, à préciser »). */
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  precision?: boolean;
}

export class ConditionChampDto {
  @ApiProperty()
  @IsString()
  cle: string;

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  valeurs: string[];
}

export class CreerChampDto {
  @ApiProperty({
    description: 'Identifiant stable : minuscules, chiffres et _',
  })
  @IsString()
  cle: string;

  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  libelle: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(150)
  libelleEn?: string | null;

  /** Aide affichée sous le champ. */
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  aide?: string | null;

  @ApiProperty({ enum: SectionFormulaire })
  @IsEnum(SectionFormulaire)
  section: SectionFormulaire;

  @ApiProperty({ enum: TypeChamp })
  @IsEnum(TypeChamp)
  type: TypeChamp;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  obligatoire?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  valeurUnique?: boolean;

  /** « Destiné au reporting » : alimente les tableaux de bord et les exports. */
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  reporting?: boolean;

  @ApiPropertyOptional({ type: [OptionChampDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => OptionChampDto)
  options?: OptionChampDto[];

  @ApiPropertyOptional({ type: ConditionChampDto, nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => ConditionChampDto)
  condition?: ConditionChampDto | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  ordre?: number;

  /** Motif ou référence de la décision, conservé dans l'historique des versions. */
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  motif?: string;
}

/** L'identifiant et le type ne changent plus une fois le champ créé. */
export class ModifierChampDto extends PartialType(
  OmitType(CreerChampDto, ['cle', 'type'] as const),
) {}

export class ActiverChampDto {
  @ApiProperty()
  @IsBoolean()
  actif: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  motif?: string;
}

export class ReordonnerChampsDto {
  @ApiProperty({
    type: [String],
    description: 'Identifiants des champs, dans le nouvel ordre',
  })
  @IsArray()
  @ArrayMaxSize(500)
  @IsUUID('all', { each: true })
  ids: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  motif?: string;
}

/** Réglage d'un champ de base : ce qui est absent reste ce que le code prévoit. */
export class ConfigurerChampBaseDto {
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  libelle?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  libelleEn?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  aide?: string | null;

  /** `null` : revenir au comportement du code. */
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsBoolean()
  obligatoire?: boolean | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  masque?: boolean;

  /** Remplace un champ texte libre par une liste ; `null` ou liste vide : retour au texte libre. */
  @ApiPropertyOptional({ type: [OptionChampDto], nullable: true })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => OptionChampDto)
  options?: OptionChampDto[] | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  motif?: string;
}
