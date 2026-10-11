import { TypeLocalite } from './entities/localite.entity';

/**
 * Le découpage du Cameroun n'est pas une chaîne unique mais **deux pyramides
 * parallèles** qui partent de la région :
 *
 *   administrative : RÉGION → DÉPARTEMENT → ARRONDISSEMENT → quartier/village
 *   sanitaire      : RÉGION → DISTRICT DE SANTÉ → AIRE DE SANTÉ → quartier/village
 *
 * Un arrondissement ne dépend donc pas d'un district de santé, et une aire de
 * santé ne dépend pas d'un arrondissement — le §9 section II les liste
 * d'ailleurs comme six champs distincts (22 à 27), pas comme un emboîtement.
 * Modéliser une chaîne linéaire ferait rejeter en bloc tout import issu de la
 * MFL, chaque district et chaque aire de santé étant déclaré « incohérent ».
 *
 * Une **commune** est le plus souvent adossée à un arrondissement, mais pas
 * toujours : elle se rattache alors directement au département (réunion du
 * 09/10/2026).
 *
 * Un quartier est rattachable à l'une ou l'autre branche selon la source de
 * données ; le district de santé se rattache à la région, ou au département
 * quand la MFL le précise.
 */
export const PARENTS_AUTORISES: Record<TypeLocalite, TypeLocalite[]> = {
  [TypeLocalite.REGION]: [],
  [TypeLocalite.DEPARTEMENT]: [TypeLocalite.REGION],
  [TypeLocalite.ARRONDISSEMENT]: [TypeLocalite.DEPARTEMENT],
  [TypeLocalite.DISTRICT]: [TypeLocalite.REGION, TypeLocalite.DEPARTEMENT],
  [TypeLocalite.COMMUNE]: [
    TypeLocalite.ARRONDISSEMENT,
    TypeLocalite.DEPARTEMENT,
  ],
  [TypeLocalite.AIRE_DE_SANTE]: [TypeLocalite.DISTRICT],
  [TypeLocalite.QUARTIER]: [
    TypeLocalite.ARRONDISSEMENT,
    TypeLocalite.COMMUNE,
    TypeLocalite.AIRE_DE_SANTE,
  ],
};

/** Une localité de ce type doit-elle avoir un parent ? Seule la région est racine. */
export function exigeUnParent(type: TypeLocalite): boolean {
  return PARENTS_AUTORISES[type].length > 0;
}

/** Le type de parent proposé est-il acceptable pour ce type d'enfant ? */
export function parentAcceptable(
  type: TypeLocalite,
  typeParent: TypeLocalite,
): boolean {
  return PARENTS_AUTORISES[type].includes(typeParent);
}

/** Formulation lisible des parents admis, pour les messages de rejet. */
export function parentsAttendus(type: TypeLocalite): string {
  return PARENTS_AUTORISES[type].join(' ou ');
}

/**
 * Profondeur du type dans le graphe : la plus longue distance depuis la
 * région. Elle sert à trier les lignes d'un import pour que tout parent soit
 * créé avant ses enfants, quel que soit l'ordre du fichier reçu.
 */
export function niveauDe(type: TypeLocalite): number {
  const parents = PARENTS_AUTORISES[type];
  if (parents.length === 0) return 0;
  return 1 + Math.max(...parents.map((p) => niveauDe(p)));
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
