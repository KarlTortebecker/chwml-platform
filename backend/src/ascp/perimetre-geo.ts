import { SelectQueryBuilder } from 'typeorm';
import { TypeLocalite } from '../geographie/entities/localite.entity';
import { COLONNES_GEO, NiveauGeo } from './ascp-liste.query';
import { Ascp } from './entities/ascp.entity';

/**
 * Périmètre géographique d'un utilisateur (§10 : un point focal régional ne
 * voit et ne modifie que sa région, une équipe cadre de district que son
 * district). `null` = périmètre national ; un tableau vide = aucun accès.
 *
 * Une fiche est rattachée à la hiérarchie par `adresse.quartierId`, la
 * localité la plus fine choisie dans la cascade (elle fait foi) : elle est dans
 * le périmètre si son chemin matérialisé passe par la localité du périmètre.
 * Seules les fiches sans `quartierId` (importées, ou saisies avant le
 * référentiel) se rabattent sur les libellés dénormalisés (`adresse.region`…).
 * C'est ce qui permet aussi un périmètre « quartier », que les libellés ne
 * savent pas exprimer.
 */
export interface EntreePerimetre {
  /** Niveau de la fiche correspondant à la localité du périmètre ; absent pour un quartier. */
  niveau?: NiveauGeo;
  nom: string;
  /** Chemin matérialisé de la localité du périmètre. */
  chemin?: string | null;
}

export type PerimetreGeo = EntreePerimetre[] | null;

const NIVEAU_PAR_TYPE: Partial<Record<TypeLocalite, NiveauGeo>> = {
  [TypeLocalite.REGION]: 'region',
  [TypeLocalite.DEPARTEMENT]: 'departement',
  [TypeLocalite.DISTRICT]: 'district',
  [TypeLocalite.ARRONDISSEMENT]: 'arrondissement',
  [TypeLocalite.AIRE_DE_SANTE]: 'aireSante',
};

/** Niveau de fiche correspondant à un type de localité ; `undefined` pour un quartier (texte libre sur la fiche). */
export const niveauDeLocalite = (type: TypeLocalite): NiveauGeo | undefined =>
  NIVEAU_PAR_TYPE[type];

interface Colonnes {
  /** Colonne du `quartierId` de la fiche. */
  quartier: string;
  /** Colonne du libellé d'un niveau. */
  niveau: (niveau: NiveauGeo) => string;
}

/**
 * Condition SQL du périmètre. Toutes les valeurs passent par `lier` (paramètres
 * liés) : ni un nom de localité ni un chemin n'atteignent le SQL sous forme de
 * texte.
 */
export function conditionPerimetre(
  perimetre: EntreePerimetre[],
  colonnes: Colonnes,
  lier: (valeur: string) => string,
): string {
  const parties: string[] = [];
  perimetre.forEach((p, i) => {
    if (p.chemin) {
      const egal = lier(p.chemin);
      const sous = lier(`${p.chemin}.%`);
      parties.push(
        `(${colonnes.quartier} IS NOT NULL AND EXISTS (SELECT 1 FROM localites lp${i} WHERE lp${i}.id = ${colonnes.quartier} AND (lp${i}."cheminHierarchique" = ${egal} OR lp${i}."cheminHierarchique" LIKE ${sous})))`,
      );
    }
    if (p.niveau) {
      parties.push(
        `(${colonnes.quartier} IS NULL AND ${colonnes.niveau(p.niveau)} = ${lier(p.nom)})`,
      );
    }
  });
  return parties.length ? `(${parties.join(' OR ')})` : 'false';
}

export function appliquerPerimetre(
  qb: SelectQueryBuilder<Ascp>,
  perimetre: PerimetreGeo,
): void {
  if (perimetre === null) return;
  if (perimetre.length === 0) {
    qb.andWhere('1 = 0');
    return;
  }
  const parametres: Record<string, string> = {};
  let n = 0;
  const sql = conditionPerimetre(
    perimetre,
    { quartier: '"a"."adresse_quartier_id"', niveau: (nv) => COLONNES_GEO[nv] },
    (valeur) => {
      const cle = `perimetre_${n++}`;
      parametres[cle] = valeur;
      return `:${cle}`;
    },
  );
  qb.andWhere(sql, parametres);
}

/** Ce qu'il faut savoir d'une localisation pour la situer par rapport à un périmètre. */
export interface Localisation {
  quartierId?: string | null;
  /** Chemin matérialisé de `quartierId`, quand il est connu. */
  chemin?: string | null;
  adresse?: Partial<Record<NiveauGeo, string | null>> | null;
}

export function dansPerimetre(
  localisation: Localisation,
  perimetre: PerimetreGeo,
): boolean {
  if (perimetre === null) return true;
  if (localisation.quartierId) {
    const chemin = localisation.chemin;
    return (
      !!chemin &&
      perimetre.some(
        (p) =>
          !!p.chemin &&
          (chemin === p.chemin || chemin.startsWith(`${p.chemin}.`)),
      )
    );
  }
  return perimetre.some(
    (p) => !!p.niveau && localisation.adresse?.[p.niveau] === p.nom,
  );
}
