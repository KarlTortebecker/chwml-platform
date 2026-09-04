import { TypeLocalite } from './entities/localite.entity';

/**
 * Ordre de la pyramide administrative/sanitaire (§9 section II du cahier des
 * charges). Sert de source unique pour deux règles :
 *  - un parent doit être du type immédiatement supérieur (cohérence
 *    hiérarchique exigée au §10 « Qualité & dédoublonnage ») ;
 *  - l'import CSV trie ses lignes par niveau pour que les parents existent
 *    avant leurs enfants.
 */
export const NIVEAUX: TypeLocalite[] = [
  TypeLocalite.REGION,
  TypeLocalite.DEPARTEMENT,
  TypeLocalite.DISTRICT,
  TypeLocalite.ARRONDISSEMENT,
  TypeLocalite.AIRE_DE_SANTE,
  TypeLocalite.QUARTIER,
];

/** Rang du type dans la pyramide (0 = REGION). */
export function niveauDe(type: TypeLocalite): number {
  return NIVEAUX.indexOf(type);
}

/** Type attendu du parent, ou null pour la racine (REGION). */
export function typeParentAttendu(type: TypeLocalite): TypeLocalite | null {
  const niveau = niveauDe(type);
  return niveau <= 0 ? null : NIVEAUX[niveau - 1];
}

/**
 * Chemin matérialisé : identifiants séparés par des points, du plus haut
 * niveau jusqu'au nœud lui-même (voir commentaire de l'entité Localite).
 */
export function construireChemin(
  cheminParent: string | null | undefined,
  id: string,
): string {
  return cheminParent ? `${cheminParent}.${id}` : id;
}
