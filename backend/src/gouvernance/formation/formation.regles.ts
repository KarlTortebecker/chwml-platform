import { ResultatFormation } from './formation.entity';

/** Adresse normalisée : la comparaison d'une adresse e-mail ne tient compte ni de la casse ni des espaces. */
export const normaliserEmail = (email: string): string =>
  email.trim().toLowerCase();

/**
 * POS-07 : l'administrateur crée le compte « après confirmation que le renforcement de capacité a été validé, comme
 * enregistré dans le journal de formation ». Le journal est en ajout seul : c'est donc la **ligne la plus récente**
 * de la personne qui fait foi, ce qui permet de corriger une erreur par une nouvelle ligne (une formation validée
 * par erreur est annulée par une ligne « non validée » enregistrée ensuite). Une dérogation motivée, elle aussi
 * inscrite au journal, lève l'obstacle.
 */
export function formationAcquise(
  lignes: readonly { resultat: ResultatFormation; createdAt: Date }[],
): boolean {
  if (!lignes.length) return false;
  const derniere = [...lignes].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  )[0];
  return (
    derniere.resultat === ResultatFormation.VALIDEE ||
    derniere.resultat === ResultatFormation.DEROGATION
  );
}
