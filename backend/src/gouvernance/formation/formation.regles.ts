import { ResultatFormation } from './formation.entity';

/** Adresse normalisée : la comparaison d'une adresse e-mail ne tient compte ni de la casse ni des espaces. */
export const normaliserEmail = (email: string): string =>
  email.trim().toLowerCase();

/**
 * POS-07 : l'administrateur crée le compte « après confirmation que le renforcement de capacité a été validé, comme
 * enregistré dans le journal de formation ». Une dérogation motivée, elle aussi inscrite au journal, lève l'obstacle.
 */
export function formationAcquise(
  lignes: readonly { resultat: ResultatFormation }[],
): boolean {
  return lignes.some(
    (l) =>
      l.resultat === ResultatFormation.VALIDEE ||
      l.resultat === ResultatFormation.DEROGATION,
  );
}
