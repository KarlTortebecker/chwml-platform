import { OmitType, PartialType } from '@nestjs/swagger';
import { IsOptional, IsString, IsDateString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { i18nValidationMessage } from 'nestjs-i18n';
import { CreateAscpDto } from './create-ascp.dto';

/**
 * DTO de mise à jour d'une fiche ASCp.
 *
 * Indispensable : `Partial<CreateAscpDto>` est un type utilitaire TypeScript,
 * effacé à la compilation. Le body du PATCH n'avait donc aucune métadonnée de
 * validation à l'exécution, la ValidationPipe globale (whitelist +
 * forbidNonWhitelisted, voir main.ts) ne s'appliquait pas, et le
 * `Object.assign(ascp, dto)` du service laissait n'importe quel porteur de
 * ASCP_UPDATE injecter des colonnes hors formulaire (`valide`, `codeAscp`,
 * `creeParId`, `valideParId`). `PartialType` (@nestjs/swagger) produit une
 * vraie classe : les décorateurs class-validator sont hérités, rendus
 * optionnels, et tout champ inconnu est désormais rejeté en 400.
 *
 * Les deux champs ajoutés ci-dessous ne sont pas des colonnes de `Ascp` : ils
 * n'ont de sens que lorsque le PATCH porte sur une fiche déjà validée et
 * bascule dans le workflow de demande de modification (§10). Ils alimentent
 * alors `DemandeModification.motif` / `.dateValiditeTemporelle` — le §10
 * demande de « fournir les informations nécessaires à l'examen de la demande
 * (… validité temporelle des nouvelles informations, motif de la demande) ».
 * Sur une fiche non validée, ils sont simplement ignorés.
 */
export class UpdateAscpDto extends PartialType(
  OmitType(CreateAscpDto, ['clientRef'] as const),
) {
  @ApiPropertyOptional({
    description:
      'Version de la fiche sur laquelle repose la modification (`updatedAt` reçu à la lecture). Si la fiche a changé depuis, le serveur répond 409 CONFLIT_VERSION au lieu d’écraser (saisie hors ligne).',
  })
  @IsOptional()
  @IsDateString(
    {},
    { message: i18nValidationMessage('validation.isDateString') },
  )
  baseUpdatedAt?: string;

  @ApiPropertyOptional({
    description:
      'Motif de la demande de modification (fiche validée uniquement, §10)',
  })
  @IsOptional()
  @IsString({ message: i18nValidationMessage('validation.isString') })
  motif?: string;

  @ApiPropertyOptional({
    description:
      'Date de prise d’effet souhaitée des nouvelles valeurs (fiche validée uniquement, §10)',
  })
  @IsOptional()
  @IsDateString(
    {},
    { message: i18nValidationMessage('validation.isDateString') },
  )
  dateValiditeTemporelle?: string;
}
