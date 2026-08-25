import { PartialType, PickType } from '@nestjs/swagger';
import { CreateDemandeDto } from './create-demande.dto';

/**
 * Modification d'une demande déjà soumise, par son auteur et tant qu'elle
 * n'a pas été examinée (§10 — Workflow : « modifier les demandes de
 * changement soumises tant qu'elles n'ont pas été examinées »).
 *
 * L'entité et l'attribut visés ne sont volontairement pas modifiables : les
 * changer reviendrait à soumettre une autre demande, et brouillerait la piste
 * d'audit de la demande d'origine. Seuls la valeur demandée, le motif et la
 * validité temporelle le sont.
 */
export class UpdateDemandeDto extends PartialType(
  PickType(CreateDemandeDto, [
    'nouvelleValeur',
    'motif',
    'dateValiditeTemporelle',
  ] as const),
) {}
