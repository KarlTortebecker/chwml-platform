import { OptionChamp } from './champs-personnalises';

/**
 * Liste prédéfinie des organisations contractuelles, transmise par la DOSTS le
 * 08/10/2026 à la suite de la réunion du 07/10 : une liste fermée plutôt qu'un
 * champ libre, dont les variantes d'écriture (majuscules, tirets) fausseraient
 * le reporting, complétée d'une option « Autres (à préciser) ».
 *
 * Le code stocké est le libellé d'origine : il reste lisible dans les exports et
 * ne change jamais, même si l'administrateur corrige ensuite un libellé.
 *
 * Chargée par `npm run seed` ; l'administrateur la modifie ensuite depuis
 * l'écran « Formulaire de la fiche » (le seed ne réécrase jamais ses retouches).
 */
export const CLE_CHAMP_ORGANISATION = 'contrat_organisationContractuelle';

const org = (libelle: string, libelleEn?: string): OptionChamp => ({
  valeur: libelle,
  libelle,
  ...(libelleEn ? { libelleEn } : {}),
});

export const ORGANISATIONS_CONTRACTUELLES: OptionChamp[] = [
  org('Plan International Cameroon'),
  org('NAFI'),
  org('KASAFRO'),
  org('GTR / RTG SIDA'),
  org('RISE (paludisme)', 'RISE (malaria)'),
  org('SHUDASER'),
  org('HEDECS'),
  org('Jhpiego'),
  org('Reach Out Cameroon'),
  org('NOLFOWOP'),
  org('Hope for a Better Future'),
  org('Positive Vision'),
  org('Fonds mondial', 'Global Fund'),
  org('UHC (Couverture santé universelle)', 'UHC (Universal Health Coverage)'),
  org('Medicine for Humanity'),
  org('EGPAF'),
  org('SAMARIYA'),
  {
    valeur: 'Autres',
    libelle: 'Autres (à préciser)',
    libelleEn: 'Other (please specify)',
    precision: true,
  },
];
