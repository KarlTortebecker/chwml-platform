import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import {
  Repository,
  DataSource,
  EntityManager,
  ILike,
  IsNull,
  MoreThan,
} from 'typeorm';
import { ColumnMetadata } from 'typeorm/metadata/ColumnMetadata';
import { I18nService, I18nContext } from 'nestjs-i18n';
import {
  DemandeModification,
  EntiteCible,
  StatutDemande,
} from './entities/demande-modification.entity';
import { CreateDemandeDto } from './dto/create-demande.dto';
import { UpdateDemandeDto } from './dto/update-demande.dto';
import { QueryDemandeDto } from './dto/query-demande.dto';
import { Ascp } from '../ascp/entities/ascp.entity';
import { ClasseEntite } from '../audit/entites-auditees';
import { Localite } from '../geographie/entities/localite.entity';
import { StructureSanitaire } from '../geographie/entities/structure-sanitaire.entity';
import { UserRoleAssignment } from '../acces/entities/user-role-assignment.entity';
import { GouvernanceParametresService } from './gouvernance-parametres.service';
import { ModeGouvernance } from './entities/parametre-gouvernance.entity';

/** Date du jour au format `date` PostgreSQL — voir même helper dans acces.service.ts. */
const AUJOURDHUI = (): string => new Date().toISOString().slice(0, 10);

/** Un attribut scalaire modifié, tel que détecté par AscpService.update(). */
export interface ChangementAttribut {
  attribut: string;
  ancienneValeur: string | null;
  nouvelleValeur: string;
}

// Entité TypeORM derrière chaque valeur d'EntiteCible : la demande est
// polymorphe (entiteType + entiteId), l'application de la valeur ne peut donc
// pas être typée statiquement.
const ENTITES_CIBLES: Record<EntiteCible, ClasseEntite> = {
  [EntiteCible.ASCP]: Ascp,
  [EntiteCible.LOCALITE]: Localite,
  [EntiteCible.STRUCTURE_SANITAIRE]: StructureSanitaire,
};

// Les attributs qu'une demande ne peut pas viser sont désormais résolus par
// GouvernanceParametresService : verrous en dur (validation, identifiant
// national, traçabilité) d'abord, paramétrage MINSANTE ensuite. Voir
// entities/parametre-gouvernance.entity.ts pour le régime et son garde-fou.

/**
 * Workflow de demande de modification (§10 — Workflow, exigences
 * obligatoires : « consulter et suivre les demandes soumises (avec filtrage
 * et recherche) » et « examiner, accepter ou refuser les demandes soumises,
 * et ce jusqu'au niveau des attributs »).
 *
 * Granularité : une demande = un attribut. Un PATCH portant sur cinq champs
 * d'une fiche validée produit cinq demandes, chacune approuvable ou refusable
 * indépendamment — c'est précisément ce que veut dire « jusqu'au niveau des
 * attributs ».
 *
 * Les valeurs sont stockées en texte (colonne `text`, lisible telle quelle
 * par l'examinateur et par le frontend) puis reconverties vers le type réel
 * de la colonne à l'approbation, via les métadonnées TypeORM — plutôt qu'un
 * JSON opaque qu'il faudrait décoder pour l'afficher.
 */
@Injectable()
export class DemandesModificationService {
  constructor(
    @InjectRepository(DemandeModification)
    private readonly repo: Repository<DemandeModification>,
    @InjectRepository(UserRoleAssignment)
    private readonly assignmentRepo: Repository<UserRoleAssignment>,
    @InjectRepository(Localite)
    private readonly localiteRepo: Repository<Localite>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly parametres: GouvernanceParametresService,
    private readonly i18n: I18nService,
  ) {}

  /**
   * Sérialise une valeur d'entité vers la représentation texte stockée dans
   * la demande. `null`/`undefined` → null côté `ancienneValeur`, chaîne vide
   * côté `nouvelleValeur` (colonne NOT NULL) — voir convertirDepuisTexte().
   */
  static formaterValeur(valeur: unknown): string | null {
    if (valeur === null || valeur === undefined) return null;
    if (valeur instanceof Date) return valeur.toISOString().slice(0, 10);
    // Les valeurs non scalaires n'ont pas leur place dans une demande (voir
    // resoudreColonne) ; sérialisées en JSON par sécurité plutôt que de
    // produire un « [object Object] » illisible pour l'examinateur.
    if (typeof valeur === 'object' || typeof valeur === 'function')
      return JSON.stringify(valeur) ?? null;
    if (typeof valeur === 'string') return valeur;
    if (
      typeof valeur === 'number' ||
      typeof valeur === 'bigint' ||
      typeof valeur === 'boolean'
    ) {
      return valeur.toString();
    }
    // Type sans représentation texte utile (symbol) — traité comme absent.
    return null;
  }

  /**
   * Reconstitue la valeur typée attendue par la colonne. Le texte vide vaut
   * « remise à vide » sur une colonne nullable — sans quoi une demande ne
   * pourrait jamais effacer une valeur.
   */
  // Public : AscpService s'en sert pour appliquer les attributs en régime
  // DIRECT, afin que la conversion texte → type de colonne soit strictement
  // la même que sur le chemin d'approbation.
  convertirDepuisTexte(texte: string, colonne: ColumnMetadata): unknown {
    const lang = I18nContext.current()?.lang;
    if (texte === '') {
      if (!colonne.isNullable) {
        throw new BadRequestException(
          this.i18n.t('gouvernance.attributObligatoireVide', {
            lang,
            args: { attribut: colonne.propertyPath },
          }),
        );
      }
      return null;
    }

    const type = String(colonne.type);
    if (colonne.type === Boolean || type === 'boolean' || type === 'bool') {
      const normalise = texte.trim().toLowerCase();
      if (['true', '1', 'oui', 'yes'].includes(normalise)) return true;
      if (['false', '0', 'non', 'no'].includes(normalise)) return false;
      throw new BadRequestException(
        this.i18n.t('gouvernance.valeurBooleenneInvalide', {
          lang,
          args: { attribut: colonne.propertyPath, valeur: texte },
        }),
      );
    }
    if (
      colonne.type === Number ||
      [
        'int',
        'int2',
        'int4',
        'int8',
        'integer',
        'smallint',
        'bigint',
        'float',
        'float4',
        'float8',
        'double precision',
        'numeric',
        'decimal',
        'real',
      ].includes(type)
    ) {
      const nombre = Number(texte);
      if (Number.isNaN(nombre)) {
        throw new BadRequestException(
          this.i18n.t('gouvernance.valeurNumeriqueInvalide', {
            lang,
            args: { attribut: colonne.propertyPath, valeur: texte },
          }),
        );
      }
      // Les colonnes `decimal` sont typées string côté entité (pg renvoie du
      // texte pour ne pas perdre en précision) — on ne les convertit pas.
      return ['numeric', 'decimal'].includes(type) ? texte : nombre;
    }
    return texte;
  }

  /**
   * Localise la colonne visée par `attribut` et refuse tout ce qui n'est pas
   * un scalaire : les collections (catégories, activités, dotations…) et les
   * géométries PostGIS n'ont pas de représentation « avant/après » en texte
   * exploitable par un examinateur.
   */
  private async resoudreColonne(
    manager: EntityManager,
    entiteType: EntiteCible,
    attribut: string,
  ): Promise<ColumnMetadata> {
    const lang = I18nContext.current()?.lang;
    const metadata = manager.connection.getMetadata(ENTITES_CIBLES[entiteType]);
    const colonne = metadata.findColumnWithPropertyPath(attribut);
    if (!colonne) {
      throw new BadRequestException(
        this.i18n.t('gouvernance.attributInconnu', {
          lang,
          args: { entiteType, attribut },
        }),
      );
    }
    if (String(colonne.type) === 'geometry' || colonne.isArray) {
      throw new BadRequestException(
        this.i18n.t('gouvernance.attributNonScalaire', {
          lang,
          args: { attribut },
        }),
      );
    }
    // Contrôlé ici, et non dans le contrôleur, pour couvrir d'un seul tenant
    // la soumission (creer) et l'application (approuver) : une demande créée
    // avant un durcissement du paramétrage ne doit pas non plus pouvoir être
    // appliquée.
    const mode = await this.parametres.modeDe(entiteType, colonne.propertyPath);
    if (mode === ModeGouvernance.INTERDIT) {
      const raison = GouvernanceParametresService.estVerrouille(
        colonne.propertyPath,
      )
        ? this.i18n.t('gouvernance.raisonGouvernanceFiche', { lang })
        : this.i18n.t('gouvernance.raisonNonModifiable', { lang });
      throw new BadRequestException(
        this.i18n.t('gouvernance.attributNonModifiable', {
          lang,
          args: { attribut, raison },
        }),
      );
    }
    return colonne;
  }

  async creer(
    dto: CreateDemandeDto,
    soumisParId: string,
  ): Promise<DemandeModification> {
    await this.resoudreColonne(
      this.dataSource.manager,
      dto.entiteType,
      dto.attribut,
    );

    const cible = await this.dataSource.manager.findOne(
      ENTITES_CIBLES[dto.entiteType],
      { where: { id: dto.entiteId } },
    );
    if (!cible) {
      const lang = I18nContext.current()?.lang;
      throw new NotFoundException(
        this.i18n.t('gouvernance.entiteIntrouvable', {
          lang,
          args: { entiteType: dto.entiteType, entiteId: dto.entiteId },
        }),
      );
    }

    return this.repo.save(
      this.repo.create({
        entiteType: dto.entiteType,
        entiteId: dto.entiteId,
        attribut: dto.attribut,
        ancienneValeur: dto.ancienneValeur ?? null,
        nouvelleValeur: dto.nouvelleValeur,
        motif: dto.motif ?? null,
        dateValiditeTemporelle: dto.dateValiditeTemporelle ?? null,
        statut: StatutDemande.SOUMISE,
        soumisParId,
      }),
    );
  }

  /**
   * Crée en lot les demandes issues d'un PATCH sur une entité déjà validée
   * (voir AscpService.update). Un attribut = une demande.
   */
  async creerLot(
    entiteType: EntiteCible,
    entiteId: string,
    changements: ChangementAttribut[],
    soumisParId: string,
    motif?: string | null,
    dateValiditeTemporelle?: string | null,
  ): Promise<DemandeModification[]> {
    const demandes = changements.map((changement) =>
      this.repo.create({
        entiteType,
        entiteId,
        attribut: changement.attribut,
        ancienneValeur: changement.ancienneValeur,
        nouvelleValeur: changement.nouvelleValeur,
        motif: motif ?? null,
        dateValiditeTemporelle: dateValiditeTemporelle ?? null,
        statut: StatutDemande.SOUMISE,
        soumisParId,
      }),
    );
    return this.repo.save(demandes);
  }

  async rechercher(query: QueryDemandeDto) {
    const { statut, entiteType, entiteId, soumisParId, search, page, limit } =
      query;

    const base: Record<string, unknown> = {};
    if (statut) base.statut = statut;
    if (entiteType) base.entiteType = entiteType;
    if (entiteId) base.entiteId = entiteId;
    if (soumisParId) base.soumisParId = soumisParId;

    // La recherche libre porte sur les trois colonnes textuelles qui font
    // sens pour un examinateur : quel attribut, pourquoi, quelle valeur.
    const where = search
      ? [
          { ...base, attribut: ILike(`%${search}%`) },
          { ...base, motif: ILike(`%${search}%`) },
          { ...base, nouvelleValeur: ILike(`%${search}%`) },
        ]
      : [base];

    const [data, total] = await this.repo.findAndCount({
      where,
      relations: ['soumisPar', 'examinePar'],
      order: { createdAt: 'DESC' },
      skip: ((page ?? 1) - 1) * (limit ?? 20),
      take: limit ?? 20,
    });

    return {
      data,
      total,
      page: page ?? 1,
      limit: limit ?? 20,
      pages: Math.ceil(total / (limit ?? 20)),
    };
  }

  /** Badge « demandes en attente » du frontend. */
  async compterEnAttente(): Promise<{ count: number }> {
    const count = await this.repo.count({
      where: { statut: StatutDemande.SOUMISE },
    });
    return { count };
  }

  async findOne(id: string): Promise<DemandeModification> {
    const demande = await this.repo.findOne({
      where: { id },
      relations: ['soumisPar', 'examinePar'],
    });
    if (!demande) {
      const lang = I18nContext.current()?.lang;
      throw new NotFoundException(
        this.i18n.t('gouvernance.demandeIntrouvable', { lang }),
      );
    }
    return demande;
  }

  /**
   * §10 : « modifier les demandes de changement soumises tant qu'elles n'ont
   * pas été examinées ». Réservé à l'auteur : un tiers qui veut autre chose
   * soumet sa propre demande, sinon la traçabilité de qui a demandé quoi
   * s'effondre.
   */
  async modifier(
    id: string,
    dto: UpdateDemandeDto,
    utilisateurId: string,
  ): Promise<DemandeModification> {
    const demande = await this.findOne(id);
    const lang = I18nContext.current()?.lang;

    if (demande.soumisParId !== utilisateurId) {
      throw new ForbiddenException(
        this.i18n.t('gouvernance.modificationReserveeAuteur', { lang }),
      );
    }
    if (demande.statut !== StatutDemande.SOUMISE) {
      throw new ConflictException(
        this.i18n.t('gouvernance.demandeDejaExamineeModif', {
          lang,
          args: { statut: demande.statut },
        }),
      );
    }

    if (dto.nouvelleValeur !== undefined)
      demande.nouvelleValeur = dto.nouvelleValeur;
    if (dto.motif !== undefined) demande.motif = dto.motif;
    if (dto.dateValiditeTemporelle !== undefined)
      demande.dateValiditeTemporelle = dto.dateValiditeTemporelle;

    return this.repo.save(demande);
  }

  /**
   * Applique la valeur demandée à l'entité cible et clôt la demande, le tout
   * dans une seule transaction : une demande ne doit jamais être marquée
   * ACCEPTEE si l'écriture sur l'entité a échoué.
   *
   * L'écriture passe par repo.save() sur l'entité chargée (et non un UPDATE
   * direct) pour que le subscriber d'audit journalise l'avant/après comme
   * pour n'importe quelle modification.
   */
  async approuver(
    id: string,
    examineParId: string,
    commentaire?: string,
  ): Promise<DemandeModification> {
    const demande = await this.findOne(id);
    this.verifierExaminable(demande);
    await this.verifierPerimetreGeographique(demande, examineParId);

    return this.dataSource.transaction(async (manager) => {
      const colonne = await this.resoudreColonne(
        manager,
        demande.entiteType,
        demande.attribut,
      );
      const cibleClass = ENTITES_CIBLES[demande.entiteType];
      const entite = await manager.findOne(cibleClass, {
        where: { id: demande.entiteId },
      });
      if (!entite) {
        const lang = I18nContext.current()?.lang;
        throw new NotFoundException(
          this.i18n.t('gouvernance.entiteIntrouvable', {
            lang,
            args: {
              entiteType: demande.entiteType,
              entiteId: demande.entiteId,
            },
          }),
        );
      }

      colonne.setEntityValue(
        entite,
        this.convertirDepuisTexte(demande.nouvelleValeur, colonne),
      );
      await manager.save(cibleClass, entite);

      demande.statut = StatutDemande.ACCEPTEE;
      demande.examineParId = examineParId;
      demande.commentaireExamen = commentaire ?? null;
      return manager.save(DemandeModification, demande);
    });
  }

  async refuser(
    id: string,
    examineParId: string,
    commentaire: string,
  ): Promise<DemandeModification> {
    const demande = await this.findOne(id);
    this.verifierExaminable(demande);
    await this.verifierPerimetreGeographique(demande, examineParId);

    demande.statut = StatutDemande.REFUSEE;
    demande.examineParId = examineParId;
    demande.commentaireExamen = commentaire;
    return this.repo.save(demande);
  }

  /**
   * §10 : un examinateur ne devrait approuver/refuser que les demandes dans
   * son périmètre géographique (un POINT_FOCAL_REGIONAL sa région, une
   * EQUIPE_CADRE_DISTRICT son district) — jusqu'ici seule la permission
   * DEMANDE_REVIEW était vérifiée, sans tenir compte du `perimetreLocaliteId`
   * de l'affectation de rôle. Dépendait du référentiel géographique (S11),
   * livré depuis.
   *
   * Une affectation sans `perimetreLocaliteId` (ADMIN_NATIONAL, UNITE_SIS_AUDIT,
   * PARTENAIRE_TECHNIQUE — voir le commentaire de UserRoleAssignment) vaut
   * périmètre national : elle autorise tout. Un examinateur qui cumule
   * plusieurs affectations est autorisé si au moins une couvre la cible.
   */
  private async verifierPerimetreGeographique(
    demande: DemandeModification,
    examineParId: string,
  ): Promise<void> {
    const affectations = await this.assignmentRepo.find({
      where: [
        { userId: examineParId, dateFin: IsNull() },
        { userId: examineParId, dateFin: MoreThan(AUJOURDHUI()) },
      ],
      relations: { perimetreLocalite: true },
    });

    // Périmètre national dès qu'une seule affectation active n'a pas de
    // perimetreLocaliteId — pas besoin d'aller chercher la localité cible.
    if (affectations.some((a) => a.perimetreLocaliteId == null)) return;

    const localiteCible = await this.resoudreLocaliteCible(demande);
    const lang = I18nContext.current()?.lang;

    // Cible sans localisation connue (ex. ASCp sans quartierId renseigné) :
    // on ne peut pas vérifier le périmètre, donc on refuse par défaut plutôt
    // que de laisser passer une demande qu'aucun examinateur régional/
    // district ne pourrait légitimement statuer dessus.
    if (!localiteCible) {
      throw new ForbiddenException(
        this.i18n.t('gouvernance.perimetreCibleInconnue', { lang }),
      );
    }

    const dansLePerimetre = affectations.some((a) => {
      const perimetre = a.perimetreLocalite;
      if (!perimetre?.cheminHierarchique) return false;
      // Même construction que localites.service.ts (détection d'ancêtre via
      // préfixe du chemin matérialisé, point final inclus pour ne pas
      // confondre "12" avec "123").
      return `${localiteCible.cheminHierarchique}.`.startsWith(
        `${perimetre.cheminHierarchique}.`,
      );
    });

    if (!dansLePerimetre) {
      throw new ForbiddenException(
        this.i18n.t('gouvernance.perimetreInsuffisant', { lang }),
      );
    }
  }

  /** Localité rattachée à la cible d'une demande, selon son type d'entité. */
  private async resoudreLocaliteCible(
    demande: DemandeModification,
  ): Promise<Localite | null> {
    if (demande.entiteType === EntiteCible.LOCALITE) {
      return this.localiteRepo.findOne({ where: { id: demande.entiteId } });
    }
    if (demande.entiteType === EntiteCible.STRUCTURE_SANITAIRE) {
      const structure = await this.dataSource.manager.findOne(
        StructureSanitaire,
        { where: { id: demande.entiteId } },
      );
      if (!structure?.localiteId) return null;
      return this.localiteRepo.findOne({ where: { id: structure.localiteId } });
    }
    // ASCP : la résidence (adresse.quartierId) fait foi pour le périmètre —
    // c'est aussi ce qu'utilise le filtre région des listes (ascp.service.ts).
    const ascp = await this.dataSource.manager.findOne(Ascp, {
      where: { id: demande.entiteId },
    });
    if (!ascp?.adresse?.quartierId) return null;
    return this.localiteRepo.findOne({
      where: { id: ascp.adresse.quartierId },
    });
  }

  private verifierExaminable(demande: DemandeModification): void {
    if (
      demande.statut !== StatutDemande.SOUMISE &&
      demande.statut !== StatutDemande.EN_REVUE
    ) {
      const lang = I18nContext.current()?.lang;
      throw new ConflictException(
        this.i18n.t('gouvernance.demandeDejaExaminee', {
          lang,
          args: { statut: demande.statut },
        }),
      );
    }
  }
}
