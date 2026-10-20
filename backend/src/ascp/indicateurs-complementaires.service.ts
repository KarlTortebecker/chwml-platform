import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Ascp } from './entities/ascp.entity';
import { QueryAnalyticsDto } from './dto/query-analytics.dto';
import { PerimetreGeo } from './perimetre-geo';
import { COLONNE_GEO, appliquerFiltresGeo } from './analytics-filtres';

export interface PointGeo {
  label: string;
  count: number;
}

/** Proportion : `count` sur `total` pour un libellé (module, équipement, maladie…). */
export interface PointTaux {
  libelle: string;
  count: number;
  total: number;
}

/** Proportion par zone géographique (axe `niveauGeo`). */
export interface PointGeoTaux {
  label: string;
  count: number;
  total: number;
}

export interface Ventilation {
  parGeo: PointGeo[];
  parTypeContrat: { label: string; count: number }[];
  parPartenaire: { label: string; count: number }[];
}

export interface IndicateursComplementaires {
  /** 5 — sexe et âge. */
  demographie: {
    sexe: { label: string; count: number }[];
    tranches: {
      tranche: string;
      masculin: number;
      feminin: number;
      total: number;
    }[];
  };
  /** 7 — contrats qui arrivent à échéance dans les 90 prochains jours. */
  echeancesContrat: Ventilation;
  /** 8 — agents bénéficiant d'une motivation financière. */
  motivationFinanciere: Ventilation;
  /** 9 — complétude des quatre variables clés. */
  completude: {
    variable: string;
    variables: { variable: string; renseignes: number; total: number }[];
    parGeo: PointGeoTaux[];
  };
  /** 10 — formation complétée, par module. */
  formation: {
    parModule: PointTaux[];
    choix: string | null;
    parGeo: PointGeoTaux[];
  };
  /** 12 — couverture en équipements. */
  equipements: {
    parRessource: PointTaux[];
    choix: string | null;
    parGeo: PointGeoTaux[];
  };
  /** 13 — couverture en intrants. */
  intrants: {
    parRessource: PointTaux[];
    choix: string | null;
    parGeo: PointGeoTaux[];
  };
  /** 14 — supervision régulière. */
  supervision: {
    reguliers: number;
    total: number;
    parGeo: PointGeoTaux[];
  };
  /** 15 — activités curatives, par maladie. */
  activitesCuratives: {
    global: { count: number; total: number };
    parMaladie: PointTaux[];
    choix: string | null;
    parGeo: PointGeoTaux[];
  };
  /** 16 — activités préventives, par maladie. */
  activitesPreventives: {
    global: { count: number; total: number };
    parMaladie: PointTaux[];
    choix: string | null;
    parGeo: PointGeoTaux[];
  };
}

/** Condition SQL (sur l'alias `a` d'ascp) de chaque variable clé de l'indicateur 9. */
const CONDITION_VARIABLE: Record<string, string> = {
  nui: 'a."codeAscp" IS NOT NULL',
  derniereSupervision: `EXISTS (SELECT 1 FROM ascp_supervisions s WHERE s."ascpId" = a.id AND s."dateDerniereSupervision" IS NOT NULL)`,
  gps: 'a.adresse_geolocalisation IS NOT NULL',
  anneeEnrolement: `EXISTS (SELECT 1 FROM ascp_parcours_formation p WHERE p."ascpId" = a.id AND p."anneeEnrolement" IS NOT NULL)`,
};

/**
 * Délai attendu entre deux supervisions, d'après la fréquence saisie sur la
 * fiche (mensuelle, trimestrielle, semestrielle, annuelle — valeur enregistrée dans la
 * langue de saisie). Sans fréquence renseignée, on retient le trimestre :
 * hypothèse à confirmer avec la DOSTS (indicateur 14).
 */
const DELAI_SUPERVISION = `(CASE
  WHEN lower(coalesce(dl.frequence, '')) ~ '^(annuel|annual|year)' THEN interval '12 months'
  WHEN lower(coalesce(dl.frequence, '')) ~ '^(semestr|semi|biannual|half)' THEN interval '6 months'
  WHEN lower(coalesce(dl.frequence, '')) ~ '^(mensu|month)' THEN interval '1 month'
  ELSE interval '3 months'
END)`;

/**
 * Indicateurs 5, 7 à 10 et 12 à 16 du tableau de bord analytique (spécifications
 * reçues le 14/09/2026). Tous partent du même socle : les fiches du périmètre de
 * l'utilisateur, après filtres géographiques, fiches fusionnées exclues. Ce
 * socle est injecté comme sous-requête, les valeurs restant des paramètres liés.
 */
@Injectable()
export class IndicateursComplementairesService {
  constructor(
    @InjectRepository(Ascp) private readonly ascpRepo: Repository<Ascp>,
  ) {}

  async calculer(
    query: QueryAnalyticsDto,
    perimetre: PerimetreGeo,
  ): Promise<IndicateursComplementaires> {
    const axe = COLONNE_GEO[query.niveauGeo ?? 'region'];
    const base = this.ascpRepo
      .createQueryBuilder('a')
      .select('a.id', 'id')
      .addSelect(`a.${axe}`, 'geo')
      .where('a."fusionneVersId" IS NULL');
    appliquerFiltresGeo(base, query, perimetre);
    const [sqlBase, parametresBruts] = base.getQueryAndParameters();
    const parametres: unknown[] = parametresBruts;
    const f = `(${sqlBase}) f`;

    /** Exécute une requête sur le socle ; `extra` complète les paramètres, numérotés à la suite. */
    const lire = <T>(sql: string, extra: unknown[] = []) =>
      this.ascpRepo.query<T[]>(sql, [...parametres, ...extra]);
    const prochain = (n = 0) => `$${parametres.length + 1 + n}`;

    const [{ total }] = await lire<{ total: number }>(
      `SELECT count(*)::int AS total FROM ${f}`,
    );
    const totauxGeo = new Map(
      (
        await lire<{ geo: string | null; n: number }>(
          `SELECT f.geo AS geo, count(*)::int AS n FROM ${f} GROUP BY f.geo`,
        )
      ).map((l) => [l.geo, l.n]),
    );
    const avecTotaux = (points: PointGeoTaux[]): PointGeoTaux[] =>
      points.map((p) => ({ ...p, total: totauxGeo.get(p.label) ?? 0 }));

    const [
      demographie,
      echeancesContrat,
      motivationFinanciere,
      completude,
      formation,
      equipements,
      intrants,
      supervision,
      activitesCuratives,
      activitesPreventives,
    ] = await Promise.all([
      this.demographie(lire, f),
      this.contrats(lire, f, prochain, query, {
        // Un contrat à échéance n'est un contrat que si l'agent est dit contractualisé (1 977 lignes de la base
        // de la DOSTS portent un type ou des dates de contrat avec « contractualisé : non »).
        condition: `ct.contractualise = true AND ct."finContrat" BETWEEN current_date AND current_date + 90`,
      }),
      this.contrats(lire, f, prochain, query, {
        condition: 'ct."motivationFinanciere" = true',
      }),
      this.completude(lire, f, query, total),
      this.formation(lire, f, prochain, query, total),
      this.ressources(lire, f, prochain, query.equipement, total, 'EQUIPEMENT'),
      this.ressources(lire, f, prochain, query.intrant, total, 'INTRANT'),
      this.supervision(lire, f),
      this.activites(
        lire,
        f,
        prochain,
        query.maladieCurative,
        total,
        'CURATIVE',
      ),
      this.activites(
        lire,
        f,
        prochain,
        query.maladiePreventive,
        total,
        'PREVENTIVE',
      ),
    ]);

    return {
      demographie,
      echeancesContrat,
      motivationFinanciere,
      completude,
      formation: { ...formation, parGeo: avecTotaux(formation.parGeo) },
      equipements: { ...equipements, parGeo: avecTotaux(equipements.parGeo) },
      intrants: { ...intrants, parGeo: avecTotaux(intrants.parGeo) },
      supervision,
      activitesCuratives: {
        ...activitesCuratives,
        parGeo: avecTotaux(activitesCuratives.parGeo),
      },
      activitesPreventives: {
        ...activitesPreventives,
        parGeo: avecTotaux(activitesPreventives.parGeo),
      },
    };
  }

  // -- 5 -------------------------------------------------------------------

  private async demographie(lire: Lire, f: string) {
    const [sexe, tranches] = await Promise.all([
      lire<{ label: string; count: number }>(
        `SELECT coalesce(a.sexe::text, 'inconnu') AS label, count(*)::int AS count
           FROM ${f} JOIN ascp a ON a.id = f.id
          GROUP BY 1 ORDER BY count DESC`,
      ),
      // Mêmes tranches que le tableau de bord principal (clés `moins25` … `55plus`).
      lire<{
        tranche: string;
        masculin: number;
        feminin: number;
        total: number;
      }>(
        `SELECT tranche,
                count(*) FILTER (WHERE sexe = 'MASCULIN')::int AS masculin,
                count(*) FILTER (WHERE sexe = 'FEMININ')::int AS feminin,
                count(*)::int AS total
           FROM (
             SELECT a.sexe,
               CASE
                 WHEN a."dateNaissance" IS NULL THEN 'inconnu'
                 WHEN DATE_PART('year', AGE(a."dateNaissance")) < 25 THEN 'moins25'
                 WHEN DATE_PART('year', AGE(a."dateNaissance")) < 35 THEN '25-34'
                 WHEN DATE_PART('year', AGE(a."dateNaissance")) < 45 THEN '35-44'
                 WHEN DATE_PART('year', AGE(a."dateNaissance")) < 55 THEN '45-54'
                 ELSE '55plus'
               END AS tranche
             FROM ${f} JOIN ascp a ON a.id = f.id
           ) t
          GROUP BY tranche`,
      ),
    ]);
    const ordre = ['moins25', '25-34', '35-44', '45-54', '55plus', 'inconnu'];
    tranches.sort(
      (x, y) => ordre.indexOf(x.tranche) - ordre.indexOf(y.tranche),
    );
    return { sexe, tranches };
  }

  // -- 7 et 8 ----------------------------------------------------------------

  private async contrats(
    lire: Lire,
    f: string,
    prochain: (n?: number) => string,
    query: QueryAnalyticsDto,
    { condition }: { condition: string },
  ): Promise<Ventilation> {
    const extra: unknown[] = [];
    let filtres = condition;
    if (query.typeContrat) {
      filtres += ` AND ct."typeContrat" = ${prochain(extra.length)}`;
      extra.push(query.typeContrat);
    }
    if (query.partenaire) {
      filtres += ` AND ct."organisationContractuelle" = ${prochain(extra.length)}`;
      extra.push(query.partenaire);
    }
    const depuis = `FROM ${f} JOIN ascp_contrats ct ON ct."ascpId" = f.id WHERE ${filtres}`;
    const ventiler = (colonne: string) =>
      lire<{ label: string | null; count: number }>(
        `SELECT ${colonne} AS label, count(DISTINCT ct."ascpId")::int AS count ${depuis}
          GROUP BY 1 ORDER BY count DESC`,
        extra,
      );
    const [parGeo, parTypeContrat, parPartenaire] = await Promise.all([
      ventiler('f.geo'),
      ventiler('ct."typeContrat"::text'),
      ventiler('ct."organisationContractuelle"'),
    ]);
    const nonVides = <T extends { label: string | null }>(l: T[]) =>
      l.filter((x) => x.label != null) as (T & { label: string })[];
    return {
      parGeo: nonVides(parGeo),
      parTypeContrat: nonVides(parTypeContrat),
      parPartenaire: nonVides(parPartenaire),
    };
  }

  // -- 9 ---------------------------------------------------------------------

  private async completude(
    lire: Lire,
    f: string,
    query: QueryAnalyticsDto,
    total: number,
  ) {
    const variable =
      query.variable && CONDITION_VARIABLE[query.variable]
        ? query.variable
        : 'nui';
    const colonnes = Object.entries(CONDITION_VARIABLE)
      .map(([v, c]) => `count(*) FILTER (WHERE ${c})::int AS "${v}"`)
      .join(', ');
    const [[ligne], parGeo] = await Promise.all([
      lire<Record<string, number>>(
        `SELECT ${colonnes} FROM ${f} JOIN ascp a ON a.id = f.id`,
      ),
      lire<PointGeoTaux | { label: null; count: number; total: number }>(
        `SELECT f.geo AS label,
                count(*) FILTER (WHERE ${CONDITION_VARIABLE[variable]})::int AS count,
                count(*)::int AS total
           FROM ${f} JOIN ascp a ON a.id = f.id
          GROUP BY f.geo ORDER BY total DESC`,
      ),
    ]);
    return {
      variable,
      variables: Object.keys(CONDITION_VARIABLE).map((v) => ({
        variable: v,
        renseignes: ligne?.[v] ?? 0,
        total,
      })),
      parGeo: parGeo.filter((p) => p.label != null),
    };
  }

  // -- 10 --------------------------------------------------------------------

  /**
   * Un module est « complété » dès qu'une validation existe pour l'agent :
   * la saisie ne porte pas d'autre statut (`statutCompletion` n'est pas
   * renseigné par le formulaire). À confirmer avec la DOSTS.
   */
  private async formation(
    lire: Lire,
    f: string,
    prochain: (n?: number) => string,
    query: QueryAnalyticsDto,
    total: number,
  ) {
    const parModule = await lire<{ libelle: string; count: number }>(
      `SELECT m.libelle AS libelle, count(DISTINCT f.id)::int AS count
         FROM modules_formation m
         LEFT JOIN ascp_validations_module v ON v."moduleFormationId" = m.id
         LEFT JOIN ascp_parcours_formation p ON p.id = v."parcoursFormationId"
         LEFT JOIN ${f} ON f.id = p."ascpId"
        GROUP BY m.libelle ORDER BY count DESC, m.libelle`,
    );
    const choix = choisir(parModule, query.module);
    const parGeo = choix
      ? await lire<PointGeoTaux>(
          `SELECT f.geo AS label, count(DISTINCT f.id)::int AS count, 0 AS total
             FROM ${f}
             JOIN ascp_parcours_formation p ON p."ascpId" = f.id
             JOIN ascp_validations_module v ON v."parcoursFormationId" = p.id
             JOIN modules_formation m ON m.id = v."moduleFormationId"
            WHERE m.libelle = ${prochain()} AND f.geo IS NOT NULL
            GROUP BY f.geo ORDER BY count DESC`,
          [choix],
        )
      : [];
    return {
      parModule: parModule.map((l) => ({ ...l, total })),
      choix,
      parGeo,
    };
  }

  // -- 12 et 13 --------------------------------------------------------------

  private async ressources(
    lire: Lire,
    f: string,
    prochain: (n?: number) => string,
    demande: string | undefined,
    total: number,
    categorie: 'EQUIPEMENT' | 'INTRANT',
  ) {
    const parRessource = await lire<{ libelle: string; count: number }>(
      `SELECT r.nom AS libelle, count(DISTINCT f.id)::int AS count
         FROM ressources r
         LEFT JOIN ascp_dotations_ressource d ON d."ressourceId" = r.id
         LEFT JOIN ${f} ON f.id = d."ascpId"
        WHERE r.categorie = '${categorie}'
        GROUP BY r.nom ORDER BY count DESC, r.nom`,
    );
    const choix = choisir(parRessource, demande);
    const parGeo = choix
      ? await lire<PointGeoTaux>(
          `SELECT f.geo AS label, count(DISTINCT f.id)::int AS count, 0 AS total
             FROM ${f}
             JOIN ascp_dotations_ressource d ON d."ascpId" = f.id
             JOIN ressources r ON r.id = d."ressourceId"
            WHERE r.nom = ${prochain()} AND r.categorie = '${categorie}' AND f.geo IS NOT NULL
            GROUP BY f.geo ORDER BY count DESC`,
          [choix],
        )
      : [];
    return {
      parRessource: parRessource.map((l) => ({ ...l, total })),
      choix,
      parGeo,
    };
  }

  // -- 14 --------------------------------------------------------------------

  private async supervision(lire: Lire, f: string) {
    const derniere = `WITH derniere AS (
        SELECT DISTINCT ON (s."ascpId") s."ascpId", s."dateDerniereSupervision" AS d, s.frequence
          FROM ascp_supervisions s
         WHERE s."dateDerniereSupervision" IS NOT NULL
         ORDER BY s."ascpId", s."dateDerniereSupervision" DESC
      )`;
    const regulier = `dl.d IS NOT NULL AND dl.d >= current_date - ${DELAI_SUPERVISION}`;
    const [[global], parGeo] = await Promise.all([
      lire<{ reguliers: number; total: number }>(
        `${derniere}
         SELECT count(*) FILTER (WHERE ${regulier})::int AS reguliers, count(*)::int AS total
           FROM ${f} LEFT JOIN derniere dl ON dl."ascpId" = f.id`,
      ),
      lire<PointGeoTaux | { label: null; count: number; total: number }>(
        `${derniere}
         SELECT f.geo AS label, count(*) FILTER (WHERE ${regulier})::int AS count, count(*)::int AS total
           FROM ${f} LEFT JOIN derniere dl ON dl."ascpId" = f.id
          GROUP BY f.geo ORDER BY total DESC`,
      ),
    ]);
    return {
      reguliers: global?.reguliers ?? 0,
      total: global?.total ?? 0,
      parGeo: parGeo.filter((p) => p.label != null),
    };
  }

  // -- 15 et 16 --------------------------------------------------------------

  /** La « maladie » est le libellé de l'activité saisie sur la fiche. */
  private async activites(
    lire: Lire,
    f: string,
    prochain: (n?: number) => string,
    demande: string | undefined,
    total: number,
    type: 'CURATIVE' | 'PREVENTIVE',
  ) {
    const [parMaladie, [global]] = await Promise.all([
      lire<{ libelle: string; count: number }>(
        `SELECT ac.libelle AS libelle, count(DISTINCT f.id)::int AS count
           FROM ascp_activites ac JOIN ${f} ON f.id = ac."ascpId"
          WHERE ac.type = '${type}'
          GROUP BY ac.libelle ORDER BY count DESC, ac.libelle`,
      ),
      lire<{ count: number }>(
        `SELECT count(DISTINCT f.id)::int AS count
           FROM ascp_activites ac JOIN ${f} ON f.id = ac."ascpId"
          WHERE ac.type = '${type}'`,
      ),
    ]);
    const choix = choisir(parMaladie, demande);
    const parGeo = choix
      ? await lire<PointGeoTaux>(
          `SELECT f.geo AS label, count(DISTINCT f.id)::int AS count, 0 AS total
             FROM ascp_activites ac JOIN ${f} ON f.id = ac."ascpId"
            WHERE ac.type = '${type}' AND ac.libelle = ${prochain()} AND f.geo IS NOT NULL
            GROUP BY f.geo ORDER BY count DESC`,
          [choix],
        )
      : [];
    return {
      global: { count: global?.count ?? 0, total },
      parMaladie: parMaladie.map((l) => ({ ...l, total })),
      choix,
      parGeo,
    };
  }
}

/**
 * Élément cartographié : celui demandé s'il existe, sinon le premier de la liste
 * (le plus couvert), pour que la carte ne soit jamais vide faute de choix.
 */
function choisir(
  liste: { libelle: string }[],
  demande: string | undefined,
): string | null {
  if (demande && liste.some((l) => l.libelle === demande)) return demande;
  return liste[0]?.libelle ?? null;
}

type Lire = <T>(sql: string, extra?: unknown[]) => Promise<T[]>;
