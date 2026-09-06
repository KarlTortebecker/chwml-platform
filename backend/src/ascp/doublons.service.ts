import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import {
  DoublonCandidat,
  StatutDoublon,
} from './entities/doublon-candidat.entity';
import { Ascp } from './entities/ascp.entity';
import { CategorieAscp } from './entities/categorie-ascp.entity';
import { ParcoursFormation } from './entities/parcours-formation.entity';
import { ValidationModule } from './entities/validation-module.entity';
import { Activite } from './entities/activite.entity';
import { Supervision } from './entities/supervision.entity';
import { Contrat } from './entities/contrat.entity';
import { DifficulteRencontree } from './entities/difficulte-rencontree.entity';
import { ZoneIntervention } from './entities/zone-intervention.entity';
import { DotationRessource } from './entities/dotation-ressource.entity';
import { BesoinRenforcement } from './entities/besoin-renforcement.entity';
import { QueryDoublonDto } from './dto/query-doublon.dto';
import { DetecterDoublonsDto } from './dto/detecter-doublons.dto';
import { FusionnerDoublonDto } from './dto/fusionner-doublon.dto';

/**
 * Poids de chaque critère dans le score de similarité. Le numéro de CNI pèse à
 * lui seul le seuil d'alerte : deux fiches partageant une CNI sont presque
 * certainement la même personne, alors qu'une homonymie de nom est fréquente.
 */
const POIDS = {
  nom: 0.4,
  prenom: 0.15,
  telephone: 0.25,
  dateNaissance: 0.15,
  cni: 0.6,
} as const;

interface PaireDetectee {
  ascpAId: string;
  ascpBId: string;
  score: number;
  criteres: string;
}

/**
 * Détection et traitement des doublons d'ASCp — §10 « Gestion des ASC »,
 * exigence obligatoire : « détecter, proposer et traiter les doublons d'ASC
 * (similarité nom/prénom, téléphone, date de naissance, identifiants,
 * rattachement) ».
 *
 * La comparaison est faite en SQL et non en mémoire : le jeu de reprise
 * compte près de 32 000 fiches, soit un demi-milliard de paires si on les
 * croisait naïvement. `pg_trgm` restreint le balayage aux fiches réellement
 * proches grâce à l'opérateur `%`, qui s'appuie sur l'index GIN.
 */
@Injectable()
export class DoublonsService {
  constructor(
    @InjectRepository(DoublonCandidat)
    private readonly repo: Repository<DoublonCandidat>,
    @InjectRepository(Ascp)
    private readonly ascpRepo: Repository<Ascp>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  // ── Détection ─────────────────────────────────────────────────────────────

  /**
   * Balaie le registre et enregistre les paires dont le score dépasse le seuil.
   * Idempotent : une paire déjà connue voit son score réactualisé, sans écraser
   * une décision humaine (une paire rejetée ou fusionnée n'est pas ressuscitée).
   */
  async detecter(dto: DetecterDoublonsDto): Promise<{
    pairesExaminees: number;
    nouvelles: number;
    actualisees: number;
    ignorees: number;
    seuil: number;
  }> {
    const seuil = dto.seuil ?? 0.5;

    const paires = await this.dataSource.query<PaireDetectee[]>(
      `
      WITH candidats AS (
        SELECT
          a.id AS "ascpAId",
          b.id AS "ascpBId",
          similarity(COALESCE(a."nomComplet",''), COALESCE(b."nomComplet",'')) AS sim_nom,
          similarity(COALESCE(a.prenom,''),      COALESCE(b.prenom,''))      AS sim_prenom,
          (a.telephone IS NOT NULL AND a.telephone = b.telephone)            AS meme_tel,
          (a."dateNaissance" IS NOT NULL AND a."dateNaissance" = b."dateNaissance") AS meme_naissance,
          (a."numeroCNI" IS NOT NULL AND a."numeroCNI" = b."numeroCNI")      AS meme_cni
        FROM ascp a
        JOIN ascp b
          ON b.id > a.id
         AND b."fusionneVersId" IS NULL
         AND (
              b."nomComplet" % a."nomComplet"
           OR (a.telephone IS NOT NULL AND b.telephone = a.telephone)
           OR (a."numeroCNI" IS NOT NULL AND b."numeroCNI" = a."numeroCNI")
         )
        WHERE a."fusionneVersId" IS NULL
      )
      SELECT
        "ascpAId",
        "ascpBId",
        LEAST(1::float8,
            sim_nom    * $1::float8
          + sim_prenom * $2::float8
          + CASE WHEN meme_tel       THEN $3::float8 ELSE 0::float8 END
          + CASE WHEN meme_naissance THEN $4::float8 ELSE 0::float8 END
          + CASE WHEN meme_cni       THEN $5::float8 ELSE 0::float8 END
        ) AS score,
        ARRAY_TO_STRING(ARRAY_REMOVE(ARRAY[
          CASE WHEN sim_nom    >= 0.4 THEN 'nom'           END,
          CASE WHEN sim_prenom >= 0.4 THEN 'prenom'        END,
          CASE WHEN meme_tel          THEN 'telephone'     END,
          CASE WHEN meme_naissance    THEN 'dateNaissance' END,
          CASE WHEN meme_cni          THEN 'numeroCNI'     END
        ], NULL), ',') AS criteres
      FROM candidats
      WHERE LEAST(1::float8,
            sim_nom    * $1::float8
          + sim_prenom * $2::float8
          + CASE WHEN meme_tel       THEN $3::float8 ELSE 0::float8 END
          + CASE WHEN meme_naissance THEN $4::float8 ELSE 0::float8 END
          + CASE WHEN meme_cni       THEN $5::float8 ELSE 0::float8 END
      ) >= $6::float8
      ORDER BY score DESC
      LIMIT $7::int
      `,
      [
        POIDS.nom,
        POIDS.prenom,
        POIDS.telephone,
        POIDS.dateNaissance,
        POIDS.cni,
        seuil,
        dto.limite ?? 500,
      ],
    );

    let nouvelles = 0;
    let actualisees = 0;
    let ignorees = 0;

    for (const paire of paires) {
      const existante = await this.repo.findOne({
        where: { ascpAId: paire.ascpAId, ascpBId: paire.ascpBId },
      });

      if (existante) {
        // Une paire déjà tranchée par un opérateur ne revient pas dans la
        // file : la détection propose, elle ne défait pas une décision.
        if (existante.statut !== StatutDoublon.DETECTE) {
          ignorees++;
          continue;
        }
        existante.scoreSimilarite = Number(paire.score);
        existante.criteresCompares = paire.criteres;
        await this.repo.save(existante);
        actualisees++;
        continue;
      }

      await this.repo.save(
        this.repo.create({
          ascpAId: paire.ascpAId,
          ascpBId: paire.ascpBId,
          scoreSimilarite: Number(paire.score),
          criteresCompares: paire.criteres,
          statut: StatutDoublon.DETECTE,
        }),
      );
      nouvelles++;
    }

    return {
      pairesExaminees: paires.length,
      nouvelles,
      actualisees,
      ignorees,
      seuil,
    };
  }

  // ── Consultation ──────────────────────────────────────────────────────────

  async rechercher(query: QueryDoublonDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const qb = this.repo
      .createQueryBuilder('d')
      .leftJoinAndSelect('d.ascpA', 'a')
      .leftJoinAndSelect('d.ascpB', 'b')
      .leftJoinAndSelect('d.traitePar', 'u')
      .orderBy('d.scoreSimilarite', 'DESC')
      .addOrderBy('d.dateDetection', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (query.statut)
      qb.andWhere('d.statut = :statut', { statut: query.statut });
    if (query.scoreMin)
      qb.andWhere('d.scoreSimilarite >= :min', { min: query.scoreMin });
    if (query.ascpId)
      qb.andWhere('(d.ascpAId = :id OR d.ascpBId = :id)', { id: query.ascpId });

    const [data, total] = await qb.getManyAndCount();
    return { data, total, page, limit, pages: Math.ceil(total / limit) };
  }

  async findOne(id: string): Promise<DoublonCandidat> {
    const doublon = await this.repo.findOne({
      where: { id },
      relations: ['ascpA', 'ascpB', 'traitePar'],
    });
    if (!doublon) throw new NotFoundException('Doublon candidat introuvable');
    return doublon;
  }

  // ── Traitement ────────────────────────────────────────────────────────────

  /** Écarte une paire : ce sont bien deux personnes différentes. */
  async rejeter(
    id: string,
    utilisateurId: string,
    commentaire?: string,
  ): Promise<DoublonCandidat> {
    const doublon = await this.findOne(id);
    if (doublon.statut === StatutDoublon.FUSIONNE) {
      throw new BadRequestException(
        'Cette paire a déjà été fusionnée : le rejet n’a plus d’objet',
      );
    }
    doublon.statut = StatutDoublon.REJETE;
    doublon.traiteParId = utilisateurId;
    doublon.dateTraitement = new Date();
    doublon.commentaire = commentaire ?? null;
    return this.repo.save(doublon);
  }

  /**
   * Fusionne deux fiches : celle désignée est conservée, l'autre est marquée
   * absorbée et sort du registre courant sans être supprimée.
   *
   * Les collections de la fiche absorbée sont rattachées à la fiche conservée,
   * en écartant les doublons sur leur clé naturelle (une même catégorie, un
   * même module, une même localité ne sont pas repris deux fois). Les colonnes
   * scalaires ne sont **pas** fusionnées automatiquement : choisir entre deux
   * numéros de CNI ou deux dates de naissance relève d'une décision humaine,
   * que l'écran de comparaison permet de prendre avant la fusion.
   */
  async fusionner(
    id: string,
    dto: FusionnerDoublonDto,
    utilisateurId: string,
  ): Promise<DoublonCandidat> {
    const doublon = await this.findOne(id);
    if (doublon.statut === StatutDoublon.FUSIONNE) {
      throw new BadRequestException('Cette paire a déjà été fusionnée');
    }

    const { conserveId } = dto;
    if (conserveId !== doublon.ascpAId && conserveId !== doublon.ascpBId) {
      throw new BadRequestException(
        'La fiche à conserver doit être l’une des deux fiches de la paire',
      );
    }
    const absorbeId =
      conserveId === doublon.ascpAId ? doublon.ascpBId : doublon.ascpAId;

    return this.dataSource.transaction(async (manager) => {
      const absorbe = await manager.findOne(Ascp, { where: { id: absorbeId } });
      if (!absorbe) throw new NotFoundException('Fiche absorbée introuvable');
      if (absorbe.fusionneVersId) {
        throw new BadRequestException(
          'Cette fiche a déjà été absorbée par une autre fusion',
        );
      }

      await this.transfererCollections(manager, absorbeId, conserveId);

      absorbe.fusionneVersId = conserveId;
      await manager.save(absorbe);

      doublon.statut = StatutDoublon.FUSIONNE;
      doublon.conserveId = conserveId;
      doublon.traiteParId = utilisateurId;
      doublon.dateTraitement = new Date();
      doublon.commentaire = dto.commentaire ?? null;
      return manager.save(doublon);
    });
  }

  /**
   * Rattache les collections de la fiche absorbée à la fiche conservée.
   * `cleNaturelle` identifie une entrée du point de vue métier : deux lignes
   * qui la partagent décrivent la même réalité, la seconde est donc écartée
   * plutôt que dupliquée. Les collections historiques (supervisions, contrats)
   * n'en ont pas : elles sont reprises intégralement, leur empilement est le
   * comportement attendu.
   */
  private async transfererCollections(
    manager: EntityManager,
    absorbeId: string,
    conserveId: string,
  ): Promise<void> {
    const collections: {
      entite: new () => { id: string; ascpId: string };
      cleNaturelle?: (ligne: Record<string, unknown>) => string;
    }[] = [
      { entite: CategorieAscp, cleNaturelle: (l) => String(l.type) },
      {
        entite: Activite,
        cleNaturelle: (l) => `${String(l.type)}|${String(l.libelle)}`,
      },
      { entite: DifficulteRencontree, cleNaturelle: (l) => String(l.type) },
      { entite: DotationRessource, cleNaturelle: (l) => String(l.ressourceId) },
      {
        entite: BesoinRenforcement,
        cleNaturelle: (l) => String(l.moduleFormationId),
      },
      { entite: ZoneIntervention, cleNaturelle: (l) => String(l.localiteId) },
      { entite: Supervision },
      { entite: Contrat },
    ];

    for (const { entite, cleNaturelle } of collections) {
      const aTransferer = await manager.find(entite, {
        where: { ascpId: absorbeId },
      });

      if (!aTransferer.length) continue;

      let existantes = new Set<string>();
      if (cleNaturelle) {
        const deja = await manager.find(entite, {
          where: { ascpId: conserveId },
        });
        existantes = new Set(
          deja.map((l) =>
            cleNaturelle(l as unknown as Record<string, unknown>),
          ),
        );
      }

      for (const ligne of aTransferer) {
        if (cleNaturelle && existantes.has(cleNaturelle(ligne))) {
          continue; // déjà présent sur la fiche conservée
        }
        ligne.ascpId = conserveId;
        await manager.save(ligne);
      }
    }

    await this.transfererParcours(manager, absorbeId, conserveId);
  }

  /**
   * Le parcours de formation est en relation 1-1 avec la fiche : on ne peut pas
   * en rattacher un second à la fiche conservée. Si elle en a déjà un, seules
   * les validations de modules absentes sont reprises ; sinon le parcours
   * entier change de rattachement.
   */
  private async transfererParcours(
    manager: EntityManager,
    absorbeId: string,
    conserveId: string,
  ): Promise<void> {
    const parcoursAbsorbe = await manager.findOne(ParcoursFormation, {
      where: { ascpId: absorbeId },
      relations: ['validations'],
    });
    if (!parcoursAbsorbe) return;

    const parcoursConserve = await manager.findOne(ParcoursFormation, {
      where: { ascpId: conserveId },
      relations: ['validations'],
    });

    if (!parcoursConserve) {
      parcoursAbsorbe.ascpId = conserveId;
      await manager.save(parcoursAbsorbe);
      return;
    }

    const dejaValides = new Set(
      (parcoursConserve.validations ?? []).map((v) => v.moduleFormationId),
    );
    for (const validation of parcoursAbsorbe.validations ?? []) {
      if (dejaValides.has(validation.moduleFormationId)) continue;
      validation.parcoursFormationId = parcoursConserve.id;
      await manager.save(ValidationModule, validation);
    }

    // L'année d'enrôlement la plus ancienne fait foi : c'est la date d'entrée
    // réelle de l'agent dans le dispositif.
    if (
      parcoursAbsorbe.anneeEnrolement &&
      (!parcoursConserve.anneeEnrolement ||
        parcoursAbsorbe.anneeEnrolement < parcoursConserve.anneeEnrolement)
    ) {
      parcoursConserve.anneeEnrolement = parcoursAbsorbe.anneeEnrolement;
      await manager.save(parcoursConserve);
    }
  }
}
