import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { Ascp } from './entities/ascp.entity';
import { CategorieAscp } from './entities/categorie-ascp.entity';
import { Contrat } from './entities/contrat.entity';
import { BesoinRenforcement } from './entities/besoin-renforcement.entity';
import { QueryAnalyticsDto } from './dto/query-analytics.dto';
import type { AuthenticatedUser } from '../acces/types/authenticated-user.type';
import { PerimetreGeo, appliquerPerimetre } from './perimetre-geo';
import { PerimetreService } from './perimetre.service';
import { FormulaireService } from '../formulaire/formulaire.service';
import {
  CLE_VALIDE,
  OptionChamp,
  TypeChamp,
} from '../formulaire/champs-personnalises';

/** Colonne dénormalisée (voir Adresse) derrière chaque niveau géographique exposé au frontend. */
const COLONNE_GEO: Record<string, string> = {
  region: 'adresse_region',
  departement: 'adresse_departement',
  district: 'adresse_district',
  arrondissement: 'adresse_arrondissement',
  aireSante: 'adresse_aire_sante',
};

export interface PointGeo {
  label: string;
  count: number;
}

export interface PointCategorie {
  categorie: string;
  actifs: number;
  total: number;
}

export interface PointModule {
  module: string;
  demandeurs: number;
  total: number;
}

/** Répartition d'un champ personnalisé « destiné au reporting » sur les fiches du périmètre. */
export interface IndicateurChampPersonnalise {
  cle: string;
  libelle: string;
  libelleEn: string | null;
  type: TypeChamp;
  options: OptionChamp[];
  /** Fiches du périmètre et des filtres. */
  total: number;
  /** Parmi elles, celles dont le champ est renseigné. */
  renseignes: number;
  /** Listes et oui/non : nombre de fiches par valeur (une fiche compte pour chaque valeur d'une liste multiple). */
  repartition?: { valeur: string; count: number }[];
  /** Nombres : somme, moyenne, minimum et maximum des valeurs renseignées. */
  statistiques?: {
    somme: number;
    moyenne: number;
    minimum: number;
    maximum: number;
  };
}

export interface IndicateursTableauDeBord {
  nouveaux: PointGeo[];
  totalParGeo: PointGeo[];
  actifsParCategorie: PointCategorie[];
  parCategorie: { categorie: string; count: number }[];
  contractualisesParGeo: PointGeo[];
  besoinRenforcementParModule: PointModule[];
}

/**
 * Les 6 indicateurs retenus pour la 1ère version du tableau de bord
 * analytique (S17), spécifications reçues le 2026-09-14 — voir
 * docs/gestion-projet/CHWML_Artefacts_PM.xlsx, onglet « Indicateurs Tableau
 * de bord ». Les indicateurs 1, 2 et 6 étaient prévus en carte : faute de
 * fond de carte administratif du Cameroun dans ce dépôt, ils sont rendus en
 * barres + tableau par niveau géographique (`niveauGeo`) — décision prise
 * avec le client en attendant que des polygones de référence soient fournis.
 */
@Injectable()
export class AnalyticsService {
  constructor(
    @InjectRepository(Ascp) private readonly ascpRepo: Repository<Ascp>,
    @InjectRepository(CategorieAscp)
    private readonly categorieRepo: Repository<CategorieAscp>,
    @InjectRepository(Contrat)
    private readonly contratRepo: Repository<Contrat>,
    @InjectRepository(BesoinRenforcement)
    private readonly besoinRepo: Repository<BesoinRenforcement>,
    private readonly perimetres: PerimetreService,
    private readonly formulaire: FormulaireService,
  ) {}

  async obtenirIndicateurs(
    query: QueryAnalyticsDto,
    utilisateur?: AuthenticatedUser,
  ): Promise<IndicateursTableauDeBord> {
    const perimetre = await this.perimetres.de(utilisateur);
    const [
      nouveaux,
      totalParGeo,
      actifsParCategorie,
      parCategorie,
      contractualisesParGeo,
      besoinRenforcementParModule,
    ] = await Promise.all([
      this.nouveaux(query, perimetre),
      this.totalParGeo(query, perimetre),
      this.actifsParCategorie(query, perimetre),
      this.parCategorie(query, perimetre),
      this.contractualisesParGeo(query, perimetre),
      this.besoinRenforcementParModule(query, perimetre),
    ]);

    return {
      nouveaux,
      totalParGeo,
      actifsParCategorie,
      parCategorie,
      contractualisesParGeo,
      besoinRenforcementParModule,
    };
  }

  /**
   * Champs ajoutés au formulaire et « destinés au reporting » (décision DOSTS du
   * 07/10/2026) : répartition de chacun sur les fiches du périmètre de
   * l'utilisateur, avec les mêmes filtres géographiques que les autres
   * indicateurs. Seuls les types qui se ventilent sont retenus (listes,
   * oui/non, nombres) ; un texte libre ou une date n'a pas de répartition lisible.
   */
  async champsPersonnalises(
    query: QueryAnalyticsDto,
    utilisateur?: AuthenticatedUser,
  ): Promise<IndicateurChampPersonnalise[]> {
    const { champs } = await this.formulaire.lire();
    const retenus = champs.filter(
      (c) =>
        c.reporting &&
        [
          TypeChamp.LISTE,
          TypeChamp.LISTE_MULTIPLE,
          TypeChamp.OUI_NON,
          TypeChamp.NOMBRE,
        ].includes(c.type),
    );
    if (!retenus.length) return [];

    const perimetre = await this.perimetres.de(utilisateur);
    const base = this.ascpRepo
      .createQueryBuilder('a')
      .select('a.id', 'id')
      .where('a."fusionneVersId" IS NULL');
    this.appliquerFiltresGeo(base, query, perimetre);
    const [sqlBase, parametres] = base.getQueryAndParameters();

    const [{ total }] = await this.ascpRepo.query<{ total: number }[]>(
      `SELECT count(*)::int AS total FROM (${sqlBase}) f`,
      parametres,
    );

    const resultat: IndicateurChampPersonnalise[] = [];
    for (const c of retenus) {
      // La clé est inscrite dans le SQL : elle ne vient que de la définition du formulaire,
      // contrôlée à la création, mais on re-vérifie ici plutôt que de faire confiance à la base.
      if (!CLE_VALIDE.test(c.cle)) continue;
      const cle = c.cle;
      const joint = `FROM ascp a2 JOIN (${sqlBase}) f ON f.id = a2.id`;
      const present = `jsonb_exists(a2."champsPersonnalises", '${cle}')`;
      const entete = {
        cle,
        libelle: c.libelle,
        libelleEn: c.libelleEn,
        type: c.type,
        options: c.options,
        total,
      };

      const [{ n }] = await this.ascpRepo.query<{ n: number }[]>(
        `SELECT count(*)::int AS n ${joint} WHERE ${present}`,
        parametres,
      );

      if (c.type === TypeChamp.NOMBRE) {
        const [s] = await this.ascpRepo.query<
          {
            somme: string | null;
            moyenne: string | null;
            minimum: string | null;
            maximum: string | null;
          }[]
        >(
          `SELECT sum(v) AS somme, avg(v) AS moyenne, min(v) AS minimum, max(v) AS maximum
             FROM (SELECT (a2."champsPersonnalises" ->> '${cle}')::numeric AS v ${joint} WHERE ${present}) t`,
          parametres,
        );
        resultat.push({
          ...entete,
          renseignes: n,
          statistiques: {
            somme: Number(s.somme ?? 0),
            moyenne: Number(s.moyenne ?? 0),
            minimum: Number(s.minimum ?? 0),
            maximum: Number(s.maximum ?? 0),
          },
        });
        continue;
      }

      const lignes =
        c.type === TypeChamp.LISTE_MULTIPLE
          ? await this.ascpRepo.query<{ valeur: string; count: number }[]>(
              `SELECT e.valeur AS valeur, count(*)::int AS count ${joint}
                 CROSS JOIN LATERAL jsonb_array_elements_text(a2."champsPersonnalises" -> '${cle}') AS e(valeur)
                WHERE jsonb_typeof(a2."champsPersonnalises" -> '${cle}') = 'array'
                GROUP BY e.valeur ORDER BY count DESC`,
              parametres,
            )
          : await this.ascpRepo.query<{ valeur: string; count: number }[]>(
              `SELECT a2."champsPersonnalises" ->> '${cle}' AS valeur, count(*)::int AS count ${joint}
                WHERE ${present} GROUP BY 1 ORDER BY count DESC`,
              parametres,
            );
      resultat.push({ ...entete, renseignes: n, repartition: lignes });
    }
    return resultat;
  }

  /** Applique les filtres géo exacts (§ "Filtres" de la spec) sur un alias `a` d'Ascp. */
  private appliquerFiltresGeo(
    qb: SelectQueryBuilder<any>,
    query: QueryAnalyticsDto,
    perimetre: PerimetreGeo,
    alias = 'a',
  ): void {
    appliquerPerimetre(qb, perimetre);
    (
      [
        'region',
        'departement',
        'district',
        'arrondissement',
        'aireSante',
      ] as const
    ).forEach((niveau) => {
      const valeur = query[niveau];
      if (valeur)
        qb.andWhere(`${alias}.${COLONNE_GEO[niveau]} = :${niveau}`, {
          [niveau]: valeur,
        });
    });
  }

  private colonneAxe(query: QueryAnalyticsDto): string {
    return COLONNE_GEO[query.niveauGeo ?? 'region'];
  }

  /** Indicateur 1 — nouveaux ASCp enregistrés sur la période, par niveau géo. */
  private async nouveaux(
    query: QueryAnalyticsDto,
    perimetre: PerimetreGeo,
  ): Promise<PointGeo[]> {
    const depuis = this.debutPeriode(query.periode ?? 'mois');
    const colonne = this.colonneAxe(query);
    const qb = this.ascpRepo
      .createQueryBuilder('a')
      .select(`a.${colonne}`, 'label')
      .addSelect('COUNT(*)', 'count')
      .where('a."fusionneVersId" IS NULL')
      .andWhere('a."createdAt" >= :depuis', { depuis })
      .groupBy(`a.${colonne}`)
      .orderBy('count', 'DESC');
    this.appliquerFiltresGeo(qb, query, perimetre);
    return this.versPointsGeo(qb);
  }

  /** Indicateur 2 — total des ASCp enregistrés à date, par niveau géo. */
  private async totalParGeo(
    query: QueryAnalyticsDto,
    perimetre: PerimetreGeo,
  ): Promise<PointGeo[]> {
    const colonne = this.colonneAxe(query);
    const qb = this.ascpRepo
      .createQueryBuilder('a')
      .select(`a.${colonne}`, 'label')
      .addSelect('COUNT(*)', 'count')
      .where('a."fusionneVersId" IS NULL')
      .groupBy(`a.${colonne}`)
      .orderBy('count', 'DESC');
    this.appliquerFiltresGeo(qb, query, perimetre);
    return this.versPointsGeo(qb);
  }

  /** Indicateur 3 — proportion d'agents actifs, par catégorie. */
  private async actifsParCategorie(
    query: QueryAnalyticsDto,
    perimetre: PerimetreGeo,
  ): Promise<PointCategorie[]> {
    const qb = this.categorieRepo
      .createQueryBuilder('c')
      .innerJoin(Ascp, 'a', 'a.id = c."ascpId" AND a."fusionneVersId" IS NULL')
      .select('c.type', 'categorie')
      .addSelect(
        `COUNT(*) FILTER (WHERE a."statutFonctionnel" = 'ACTIF')`,
        'actifs',
      )
      .addSelect('COUNT(*)', 'total')
      .groupBy('c.type')
      .orderBy('total', 'DESC');
    this.appliquerFiltresGeo(qb, query, perimetre, 'a');
    const lignes = await qb.getRawMany<{
      categorie: string;
      actifs: string;
      total: string;
    }>();
    return lignes.map((l) => ({
      categorie: l.categorie,
      actifs: Number(l.actifs),
      total: Number(l.total),
    }));
  }

  /** Indicateur 4 — total d'agents (actifs ou non), par catégorie. */
  private async parCategorie(
    query: QueryAnalyticsDto,
    perimetre: PerimetreGeo,
  ): Promise<{ categorie: string; count: number }[]> {
    const qb = this.categorieRepo
      .createQueryBuilder('c')
      .innerJoin(Ascp, 'a', 'a.id = c."ascpId" AND a."fusionneVersId" IS NULL')
      .select('c.type', 'categorie')
      .addSelect('COUNT(*)', 'count')
      .groupBy('c.type')
      .orderBy('count', 'DESC');
    this.appliquerFiltresGeo(qb, query, perimetre, 'a');
    const lignes = await qb.getRawMany<{ categorie: string; count: string }>();
    return lignes.map((l) => ({
      categorie: l.categorie,
      count: Number(l.count),
    }));
  }

  /** Indicateur 6 — agents contractualisés, par niveau géo (filtrable par type de contrat / catégorie). */
  private async contractualisesParGeo(
    query: QueryAnalyticsDto,
    perimetre: PerimetreGeo,
  ): Promise<PointGeo[]> {
    const colonne = this.colonneAxe(query);
    const qb = this.contratRepo
      .createQueryBuilder('ct')
      .innerJoin(Ascp, 'a', 'a.id = ct."ascpId" AND a."fusionneVersId" IS NULL')
      .select(`a.${colonne}`, 'label')
      .addSelect('COUNT(DISTINCT ct."ascpId")', 'count')
      .where('ct.contractualise = true')
      .groupBy(`a.${colonne}`)
      .orderBy('count', 'DESC');
    if (query.typeContrat)
      qb.andWhere('ct."typeContrat" = :typeContrat', {
        typeContrat: query.typeContrat,
      });
    if (query.categorie) {
      qb.innerJoin(
        CategorieAscp,
        'cat',
        'cat."ascpId" = a.id AND cat.type = :categorie',
        { categorie: query.categorie },
      );
    }
    this.appliquerFiltresGeo(qb, query, perimetre, 'a');
    return this.versPointsGeo(qb);
  }

  /** Indicateur 11 — besoin de renforcement de capacités, par module demandé. */
  private async besoinRenforcementParModule(
    query: QueryAnalyticsDto,
    perimetre: PerimetreGeo,
  ): Promise<PointModule[]> {
    const qb = this.besoinRepo
      .createQueryBuilder('br')
      .innerJoin('br.moduleFormation', 'mf')
      .innerJoin(Ascp, 'a', 'a.id = br."ascpId" AND a."fusionneVersId" IS NULL')
      .select('mf.libelle', 'module')
      .addSelect('COUNT(DISTINCT br."ascpId")', 'demandeurs')
      .groupBy('mf.libelle')
      .orderBy('demandeurs', 'DESC');
    this.appliquerFiltresGeo(qb, query, perimetre, 'a');
    const lignes = await qb.getRawMany<{
      module: string;
      demandeurs: string;
    }>();

    // Dénominateur = total d'ASCp dans le même périmètre géo (§ "Dénominateur"
    // de la spec : nombre total d'ASCp, pas nombre de demandeurs cumulés).
    const totalQb = this.ascpRepo
      .createQueryBuilder('a')
      .where('a."fusionneVersId" IS NULL');
    this.appliquerFiltresGeo(totalQb, query, perimetre);
    const total = await totalQb.getCount();

    return lignes.map((l) => ({
      module: l.module,
      demandeurs: Number(l.demandeurs),
      total,
    }));
  }

  private async versPointsGeo(
    qb: SelectQueryBuilder<any>,
  ): Promise<PointGeo[]> {
    const lignes = await qb.getRawMany<{
      label: string | null;
      count: string;
    }>();
    return lignes
      .filter((l) => l.label != null)
      .map((l) => ({ label: l.label as string, count: Number(l.count) }));
  }

  private debutPeriode(periode: 'mois' | 'trimestre' | 'annee'): Date {
    const maintenant = new Date();
    if (periode === 'annee') return new Date(maintenant.getFullYear(), 0, 1);
    if (periode === 'trimestre') {
      const trimestre = Math.floor(maintenant.getMonth() / 3);
      return new Date(maintenant.getFullYear(), trimestre * 3, 1);
    }
    return new Date(maintenant.getFullYear(), maintenant.getMonth(), 1);
  }
}
