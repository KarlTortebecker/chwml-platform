import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { readFile } from 'fs/promises';
import { join } from 'path';
import { In, Repository } from 'typeorm';
import { Ascp, StatutASC } from '../ascp/entities/ascp.entity';
import { TypeCategorieAscp } from '../ascp/entities/categorie-ascp.entity';
import { PerimetreService } from '../ascp/perimetre.service';
import { appliquerPerimetre } from '../ascp/perimetre-geo';
import { Localite, TypeLocalite } from '../geographie/entities/localite.entity';
import type { AuthenticatedUser } from '../acces/types/authenticated-user.type';
import {
  Couche,
  LigneEffectifs,
  Localisation,
  Niveau,
  Referentiel,
  remplirCouche,
} from './couverture';

/** Dossier des couches du SIG-ASC (voir tools/geo/preparer-couches-sig.mjs), copié dans dist. */
const DOSSIER = join(__dirname, 'couches');

/** Données du module « Ciblage » (AccessMod), servies telles quelles. */
export const FICHIERS_CIBLAGE = new Set([
  'nation_5km.json',
  'Access5km_nation.json',
  'Access5km_region.json',
  'Access5km_departement.json',
  'Access5km_arrondissement.json',
  'Access5km_districts_sante.json',
  'Access5km_aires_sante.json',
  'pop_uncovered_raster.json',
  'pop_uncovered_raster.png',
]);

/**
 * Champ personnalisé (section Suivi) qui distingue, parmi les fiches chargées
 * depuis la base des programmes, les agents « NON_RECENSE » (déclarés, pas encore
 * recensés) et « RETIRE » (signalés par les régions comme n'exerçant plus). Sans ce
 * champ, toutes les fiches sont des agents recensés.
 */
const CHAMP_SITUATION = 'situation_recensement';
const SITUATION_NON_RECENSE = 'NON_RECENSE';
const SITUATION_RETIRE = 'RETIRE';

/** Le référentiel change rarement (seed, synchronisation MFL) : relu au plus toutes les dix minutes. */
const DUREE_REFERENTIEL_MS = 10 * 60 * 1000;

export interface CoucheCouverture extends Couche {
  /** Membre étranger GeoJSON (RFC 7946 §6.1) : ignoré par Leaflet, utile au tableau de bord. */
  meta: Localisation & { niveau: Niveau; genereLe: string; source: string };
}

@Injectable()
export class GeospatialService {
  private readonly couches = new Map<Niveau, Promise<Couche>>();
  private referentiel: { valeur: Referentiel; lu: number } | null = null;

  constructor(
    @InjectRepository(Ascp) private readonly ascps: Repository<Ascp>,
    @InjectRepository(Localite)
    private readonly localites: Repository<Localite>,
    private readonly perimetres: PerimetreService,
  ) {}

  /** Couche d'un niveau, effectifs du périmètre de l'utilisateur compris. */
  async couverture(
    niveau: Niveau,
    utilisateur: AuthenticatedUser,
  ): Promise<CoucheCouverture> {
    const [couche, aires, lignes, referentiel] = await Promise.all([
      this.couche(niveau),
      this.couche('aires_sante'),
      this.effectifs(utilisateur),
      this.lireReferentiel(),
    ]);
    const resultat = remplirCouche(niveau, couche, aires, lignes, referentiel);
    return {
      ...resultat.couche,
      meta: {
        ...resultat.localisation,
        niveau,
        genereLe: new Date().toISOString(),
        source:
          'Effectifs : registre LMASC. Population : WorldPop 2026. Accessibilité : AccessMod (SIG-ASC, DOSTS).',
      },
    };
  }

  /** Fichier du module « Ciblage » (liste fermée : jamais de chemin fourni par le client). */
  async fichierCiblage(nom: string): Promise<Buffer> {
    if (!FICHIERS_CIBLAGE.has(nom))
      throw new NotFoundException('Fichier inconnu');
    return readFile(join(DOSSIER, nom));
  }

  private couche(niveau: Niveau): Promise<Couche> {
    let c = this.couches.get(niveau);
    if (!c) {
      c = readFile(join(DOSSIER, `${niveau}_5km.json`), 'utf8').then(
        (t) => JSON.parse(t) as Couche,
      );
      // Un échec de lecture ne doit pas rester en cache.
      c.catch(() => this.couches.delete(niveau));
      this.couches.set(niveau, c);
    }
    return c;
  }

  /**
   * Effectifs par adresse (région, district, aire), fiches du périmètre de
   * l'utilisateur, fusionnées et agents retirés exclus. Actifs et à remplacer
   * (inactifs, décédés) des seuls agents recensés ; les agents des listes des
   * programmes pas encore recensés ne comptent que dans les ASCp « non
   * recensés » (EFF_ASCP_NR). `fiches` compte tous les agents non retirés : une aire
   * est documentée si elle en porte au moins un, recensé ou non — c'est ce que
   * donne la base du Dr Wasnyo (51 aires qui n'ont que des non recensés y sont
   * « aucun_ascp_actif »). Par catégorie, les actifs seulement (carte 1).
   */
  private async effectifs(
    utilisateur: AuthenticatedUser,
  ): Promise<LigneEffectifs[]> {
    const situation = `coalesce(a."champsPersonnalises"->>'${CHAMP_SITUATION}', '')`;
    const recense = `${situation} = ''`;
    const aCategorie = (...types: TypeCategorieAscp[]) =>
      `EXISTS (SELECT 1 FROM ascp_categories c WHERE c."ascpId" = a.id AND c.type IN (${types.map((t) => `'${t}'`).join(', ')}))`;
    const categorie = (...types: TypeCategorieAscp[]) =>
      `count(*) FILTER (WHERE a."statutFonctionnel" = '${StatutASC.ACTIF}' AND ${recense} AND ${aCategorie(...types)})::int`;
    const qb = this.ascps
      .createQueryBuilder('a')
      .select('a.adresse_region', 'region')
      .addSelect('a.adresse_district', 'district')
      .addSelect('a.adresse_aire_sante', 'aire')
      .addSelect('count(*)::int', 'fiches')
      .addSelect(
        `count(*) FILTER (WHERE a."statutFonctionnel" = '${StatutASC.ACTIF}' AND ${recense})::int`,
        'actifs',
      )
      .addSelect(
        `count(*) FILTER (WHERE a."statutFonctionnel" IN ('${StatutASC.INACTIF}', '${StatutASC.DECEDE}') AND ${recense})::int`,
        'inactifs',
      )
      .addSelect(
        `count(*) FILTER (WHERE ${situation} = '${SITUATION_NON_RECENSE}' AND ${aCategorie(TypeCategorieAscp.ASCP)})::int`,
        'ascpNonRecenses',
      )
      .addSelect(categorie(TypeCategorieAscp.ASCP), 'ascp')
      .addSelect(categorie(TypeCategorieAscp.ACCRA), 'accra')
      .addSelect(categorie(TypeCategorieAscp.APS), 'aps')
      .addSelect(categorie(TypeCategorieAscp.PERE_EDUCATEUR), 'pereEducateur')
      .addSelect(
        categorie(TypeCategorieAscp.MERE_NAVIGATEUR),
        'mereNavigatrice',
      )
      .addSelect(categorie(TypeCategorieAscp.RELAIS_COMMUNAUTAIRE), 'relais')
      .addSelect(
        categorie(
          TypeCategorieAscp.DISTRIBUTEUR_COMMUNAUTAIRE,
          TypeCategorieAscp.MENTOR_COMMUNAUTAIRE_TB,
          TypeCategorieAscp.PAPA_CHAMPION,
          TypeCategorieAscp.AUTRE,
        ),
        'autres',
      )
      .where('a."fusionneVersId" IS NULL')
      .andWhere(`${situation} <> '${SITUATION_RETIRE}'`)
      .groupBy('a.adresse_region')
      .addGroupBy('a.adresse_district')
      .addGroupBy('a.adresse_aire_sante');
    appliquerPerimetre(qb, await this.perimetres.de(utilisateur));
    return qb.getRawMany<LigneEffectifs>();
  }

  private async lireReferentiel(): Promise<Referentiel> {
    if (
      this.referentiel &&
      Date.now() - this.referentiel.lu < DUREE_REFERENTIEL_MS
    )
      return this.referentiel.valeur;
    const noeuds = await this.localites.find({
      where: {
        type: In([TypeLocalite.DISTRICT, TypeLocalite.AIRE_DE_SANTE]),
      },
      select: {
        id: true,
        nom: true,
        type: true,
        codeSource: true,
        parentId: true,
      },
    });
    const parId = new Map(noeuds.map((n) => [n.id, n]));
    const valeur: Referentiel = { districts: new Map(), aires: new Map() };
    for (const n of noeuds) {
      if (!n.codeSource) continue;
      if (n.type === TypeLocalite.DISTRICT)
        valeur.districts.set(n.codeSource, n.nom);
      else {
        const district = n.parentId ? parId.get(n.parentId) : undefined;
        if (district)
          valeur.aires.set(n.codeSource, {
            aire: n.nom,
            district: district.nom,
          });
      }
    }
    this.referentiel = { valeur, lu: Date.now() };
    return valeur;
  }
}
