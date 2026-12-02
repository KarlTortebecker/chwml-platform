import { Brackets, SelectQueryBuilder } from 'typeorm';
import { Ascp } from './entities/ascp.entity';
import { dateLimiteTraitement } from './delai-traitement';
import {
  CRITERES_TRI,
  CritereTri,
  FiltresGeoDto,
  NIVEAUX_TRI_MAX,
  QueryAscpDto,
} from './dto/query-ascp.dto';

/**
 * Construction de la requête de la liste des ASCp : filtres combinés (ET entre
 * critères, OU entre les valeurs d'un même critère) et tri multi-niveaux.
 *
 * Tout passe par des paramètres liés et une liste blanche de colonnes : ni
 * valeur de filtre ni clé de tri n'atteignent le SQL sous forme de texte.
 */

/** Colonne dénormalisée (voir Adresse) derrière chaque niveau géographique. */
export const COLONNES_GEO = {
  region: 'a.adresse.region',
  departement: 'a.adresse.departement',
  district: 'a.adresse.district',
  arrondissement: 'a.adresse.arrondissement',
  commune: 'a.adresse.commune',
  aireSante: 'a.adresse.aireSante',
} as const;

export type NiveauGeo = keyof typeof COLONNES_GEO;

export const NIVEAUX_GEO = Object.keys(COLONNES_GEO) as NiveauGeo[];

/**
 * Critère de tri -> expression SQL. `inverse` : l'âge croît quand la date de
 * naissance décroît, l'ordre demandé est donc retourné.
 */
const COLONNE_TRI: Record<CritereTri, { colonne: string; inverse?: boolean }> =
  {
    nomComplet: { colonne: 'a.nomComplet' },
    codeAscp: { colonne: 'a.codeAscp' },
    region: { colonne: COLONNES_GEO.region },
    departement: { colonne: COLONNES_GEO.departement },
    district: { colonne: COLONNES_GEO.district },
    arrondissement: { colonne: COLONNES_GEO.arrondissement },
    aireSante: { colonne: COLONNES_GEO.aireSante },
    quartier: { colonne: 'a.adresse.quartierDomicile' },
    dateNaissance: { colonne: 'a.dateNaissance' },
    age: { colonne: 'a.dateNaissance', inverse: true },
    sexe: { colonne: 'a.sexe' },
    statut: { colonne: 'a.statutFonctionnel' },
    niveauScolaire: { colonne: 'a.backgroundProfessionnel.niveauScolaire' },
    createdAt: { colonne: 'a.createdAt' },
  };

export interface NiveauTri {
  cle: CritereTri;
  ordre: 'ASC' | 'DESC';
}

/** Filtres sur les valeurs de la hiérarchie géographique, partagés avec les facettes. */
export function appliquerFiltresGeo(
  qb: SelectQueryBuilder<Ascp>,
  filtres: FiltresGeoDto,
): void {
  for (const niveau of NIVEAUX_GEO) {
    const valeurs = filtres[niveau];
    if (valeurs?.length) {
      qb.andWhere(`${COLONNES_GEO[niveau]} IN (:...geo_${niveau})`, {
        [`geo_${niveau}`]: valeurs,
      });
    }
  }
}

/** Date locale AAAA-MM-JJ (les dates de naissance sont des `date`, sans fuseau). */
function versDateIso(d: Date): string {
  const mois = String(d.getMonth() + 1).padStart(2, '0');
  const jour = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mois}-${jour}`;
}

const escapeLike = (texte: string) => texte.replace(/[\\%_]/g, (c) => `\\${c}`);

export function appliquerFiltresListe(
  qb: SelectQueryBuilder<Ascp>,
  q: QueryAscpDto,
): void {
  // Une fiche absorbée par une fusion de doublons sort de la liste courante :
  // elle reste consultable par son identifiant et dans l'audit, mais ne doit
  // plus apparaître dans les listes ni être comptée deux fois.
  qb.where('a.fusionneVersId IS NULL');

  if (q.search) {
    // Pas de recherche sur le téléphone : champ masqué pour certains rôles,
    // le rendre interrogeable permettrait de le deviner malgré le masquage.
    qb.andWhere(
      new Brackets((b) => {
        b.where('a.nomComplet ILIKE :recherche')
          .orWhere('a.prenom ILIKE :recherche')
          .orWhere('a.codeAscp ILIKE :recherche');
      }),
      { recherche: `%${escapeLike(q.search)}%` },
    );
  }

  if (q.structureRattachementActuelleId) {
    qb.andWhere('a.structureRattachementActuelleId = :structureId', {
      structureId: q.structureRattachementActuelleId,
    });
  }

  if (q.statut?.length)
    qb.andWhere('a.statutFonctionnel IN (:...statuts)', { statuts: q.statut });
  if (q.statutValidation?.length) {
    qb.andWhere('a.statutValidation IN (:...statutsValidation)', {
      statutsValidation: q.statutValidation,
    });
  }
  if (q.enRetard) {
    qb.andWhere("a.statutValidation IN ('SOUMISE','ENREGISTREE','CONFIRMEE')");
    qb.andWhere('COALESCE(a.statutDepuis, a.updatedAt) < :limiteTraitement', {
      limiteTraitement: dateLimiteTraitement(),
    });
  }
  if (q.sexe?.length) qb.andWhere('a.sexe IN (:...sexes)', { sexes: q.sexe });
  if (q.statutMatrimonial?.length) {
    qb.andWhere('a.statutMatrimonial IN (:...statutsMatrimoniaux)', {
      statutsMatrimoniaux: q.statutMatrimonial,
    });
  }
  if (q.conditionPhysique?.length) {
    qb.andWhere('a.conditionPhysique IN (:...conditionsPhysiques)', {
      conditionsPhysiques: q.conditionPhysique,
    });
  }
  if (q.niveauScolaire?.length) {
    qb.andWhere('a.backgroundProfessionnel.niveauScolaire IN (:...niveaux)', {
      niveaux: q.niveauScolaire,
    });
  }

  appliquerFiltresGeo(qb, q);
  appliquerFiltreAge(qb, q);

  // Un ASCp peut cumuler plusieurs catégories et contrats : EXISTS évite les
  // jointures qui dupliqueraient les lignes et fausseraient total/pagination.
  if (q.categorie?.length) {
    qb.andWhere(
      `EXISTS (SELECT 1 FROM ascp_categories c WHERE c."ascpId" = a.id AND c.type IN (:...categories))`,
      { categories: q.categorie },
    );
  }

  if (q.contractualise === false) {
    qb.andWhere(
      `NOT EXISTS (SELECT 1 FROM ascp_contrats ct WHERE ct."ascpId" = a.id AND ct.contractualise = true)`,
    );
  }
  if (q.contractualise === true || q.typeContrat?.length) {
    const conditions = ['ct."ascpId" = a.id'];
    const parametres: Record<string, unknown> = {};
    if (q.contractualise === true) conditions.push('ct.contractualise = true');
    if (q.typeContrat?.length) {
      conditions.push('ct."typeContrat" IN (:...typesContrat)');
      parametres.typesContrat = q.typeContrat;
    }
    qb.andWhere(
      `EXISTS (SELECT 1 FROM ascp_contrats ct WHERE ${conditions.join(' AND ')})`,
      parametres,
    );
  }

  if (q.besoinRenforcement != null) {
    qb.andWhere('a.besoinRenforcement = :besoinRenforcement', {
      besoinRenforcement: q.besoinRenforcement,
    });
  }
  if (q.valide != null) qb.andWhere('a.valide = :valide', { valide: q.valide });

  if (q.createdFrom) {
    qb.andWhere('a.createdAt >= CAST(:createdFrom AS date)', {
      createdFrom: q.createdFrom,
    });
  }
  if (q.createdTo) {
    // Borne haute incluse : « jusqu'au 30/09 » couvre toute la journée du 30.
    qb.andWhere('a.createdAt < (CAST(:createdTo AS date) + 1)', {
      createdTo: q.createdTo,
    });
  }
}

/**
 * Âge -> plage de dates de naissance (un âge ne se filtre pas directement,
 * seule la date de naissance est stockée). ageMin=20 exclut les nés après
 * (aujourd'hui - 20 ans) ; ageMax=30 exclut les nés avant (aujourd'hui - 31 ans).
 */
function appliquerFiltreAge(
  qb: SelectQueryBuilder<Ascp>,
  { ageMin, ageMax }: QueryAscpDto,
): void {
  const aujourdhui = new Date();
  const [an, mois, jour] = [
    aujourdhui.getFullYear(),
    aujourdhui.getMonth(),
    aujourdhui.getDate(),
  ];
  if (ageMin != null) {
    qb.andWhere('a.dateNaissance <= :naissanceMax', {
      naissanceMax: versDateIso(new Date(an - ageMin, mois, jour)),
    });
  }
  if (ageMax != null) {
    qb.andWhere('a.dateNaissance >= :naissanceMin', {
      naissanceMin: versDateIso(new Date(an - ageMax - 1, mois, jour + 1)),
    });
  }
}

/** `tri` (multi-niveaux) > `sortBy`/`sortOrder` (un niveau) > plus récents d'abord. */
export function lireNiveauxTri(q: QueryAscpDto): NiveauTri[] {
  if (q.tri) {
    const vus = new Set<string>();
    const niveaux: NiveauTri[] = [];
    for (const segment of q.tri.split(',')) {
      const [cle, ordre = 'ASC'] = segment.split(':');
      // Le DTO a déjà validé la forme ; on ne garde que la première occurrence
      // d'une clé (un critère trié deux fois n'a pas de sens).
      if (!(CRITERES_TRI as readonly string[]).includes(cle) || vus.has(cle))
        continue;
      vus.add(cle);
      niveaux.push({ cle: cle as CritereTri, ordre: ordre as 'ASC' | 'DESC' });
    }
    return niveaux.slice(0, NIVEAUX_TRI_MAX);
  }
  if (q.sortBy) return [{ cle: q.sortBy, ordre: q.sortOrder ?? 'ASC' }];
  return [{ cle: 'createdAt', ordre: 'DESC' }];
}

export function appliquerTri(
  qb: SelectQueryBuilder<Ascp>,
  q: QueryAscpDto,
): void {
  lireNiveauxTri(q).forEach(({ cle, ordre }, i) => {
    const { colonne, inverse } = COLONNE_TRI[cle];
    const sens = inverse ? (ordre === 'ASC' ? 'DESC' : 'ASC') : ordre;
    // Valeurs absentes en fin de liste quel que soit le sens : sinon un tri
    // décroissant par département commencerait par les fiches sans adresse.
    if (i === 0) qb.orderBy(colonne, sens, 'NULLS LAST');
    else qb.addOrderBy(colonne, sens, 'NULLS LAST');
  });
  // Départage stable : sans lui, des lignes ex æquo peuvent se répéter ou
  // disparaître d'une page à l'autre.
  qb.addOrderBy('a.id', 'ASC');
}
