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
