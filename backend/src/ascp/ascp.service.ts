import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import {
  Repository,
  In,
  DataSource,
  EntityManager,
  FindOptionsWhere,
} from 'typeorm';
import { I18nService, I18nContext } from 'nestjs-i18n';
import { Ascp, StatutASC, StatutValidation } from './entities/ascp.entity';
import { ActionValidation, decider, peutModifier } from './validation-workflow';
import { dateLimiteTraitement } from './delai-traitement';
import { CacheCourt } from '../common/cache-court';
import { join } from 'path';
import { NOM_PHOTO } from './ascp-photo.multer';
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
import {
  AscpAuditLog,
  TypeActionAudit,
} from './entities/ascp-audit-log.entity';
import { Ressource } from '../referentiels/entities/ressource.entity';
import { ModuleFormation } from '../referentiels/entities/module-formation.entity';
import { Localite } from '../geographie/entities/localite.entity';
import { Role } from '../acces/entities/role.entity';
import {
  PerimetreGeo,
  appliquerPerimetre,
  conditionPerimetre,
} from './perimetre-geo';
import { PerimetreService } from './perimetre.service';
import type { AuthenticatedUser } from '../acces/types/authenticated-user.type';
import { executerAvecAction } from '../audit/audit-context';
import {
  DemandesModificationService,
  ChangementAttribut,
} from '../gouvernance/demandes-modification.service';
import { GouvernanceParametresService } from '../gouvernance/gouvernance-parametres.service';
import { ModeGouvernance } from '../gouvernance/entities/parametre-gouvernance.entity';
import {
  DemandeModification,
  EntiteCible,
} from '../gouvernance/entities/demande-modification.entity';
import { CreateAscpDto, PointDto } from './dto/create-ascp.dto';
import { UpdateAscpDto } from './dto/update-ascp.dto';
import { QueryAscpDto } from './dto/query-ascp.dto';
import { QueryHistoriqueDto } from './dto/query-historique.dto';
import { FiltresGeoDto } from './dto/query-ascp.dto';
import { FormulaireService } from '../formulaire/formulaire.service';
import {
  fusionnerValeurs,
  validerChampsPersonnalises,
} from '../formulaire/champs-personnalises';
import {
  CHAMPS_BASE,
  CHAMP_BASE_PAR_CLE,
  valeurAuChemin,
} from '../formulaire/champs-base';
import { QuerySyncDto } from './dto/query-sync.dto';
import {
  COLONNES_GEO,
  NIVEAUX_GEO,
  NiveauGeo,
  appliquerFiltresGeo,
  appliquerFiltresListe,
  appliquerTri,
} from './ascp-liste.query';

/** Clés du DTO qui portent une collection liée, et non une colonne de `Ascp`. */
const CLES_COLLECTIONS = [
  'categories',
  'parcoursFormation',
  'activites',
  'supervision',
  'contrat',
  'difficultes',
  'dotations',
  'besoinsRenforcementModuleIds',
  'zonesInterventionLocaliteIds',
] as const;

/** Clés de pilotage du workflow §10, jamais persistées sur l'entité. */
const CLES_WORKFLOW = [
  'motif',
  'dateValiditeTemporelle',
  'baseUpdatedAt',
  // Traités à part : ce sont des valeurs de champs personnalisés, validées contre le formulaire.
  'champsPersonnalises',
] as const;

/**
 * Champs nominatifs masqués dans l'historique pour les rôles à privilège
 * réduit (§7 proposition, « masquage de champs sensibles » ; §10 « protéger
 * les données personnelles ASC par contrôle d'accès fin, masquage de champs
 * sensibles »).
 */
const MASQUE = '••••••';

const CHAMPS_SENSIBLES = new Set([
  'numeroCNI',
  'numeroMinfi',
  'dateDelivranceCNI',
  'telephone',
  'telephoneSecondaire',
  'email',
  'dateNaissance',
  'nomMere',
]);

/** Lignes brutes des requêtes agrégées de `AscpService.stats()`. */
export interface TotauxStats {
  total: number;
  actifs: number;
  inactifs: number;
  decedes: number;
  valides: number;
  /** Fiches en attente d'une étape de validation depuis plus de 10 jours ouvrables (POS-01). */
  enRetard: number;
  nouveauxMois: number;
  nouveauxMoisPrecedent: number;
  femmes: number;
  hommes: number;
  besoinRenforcement: number;
  ageMoyen: string | null;
}
export interface PointRegion {
  region: string;
  count: number;
}
export interface PointDepartement extends PointRegion {
  departement: string;
}
export interface PointTrancheAge {
  tranche: string;
  masculin: number;
  feminin: number;
  total: number;
}
export interface PointMois {
  mois: string;
  count: number;
}
export interface PointCategorie {
  categorie: string;
  count: number;
}
export interface PointNiveau {
  niveau: string;
  count: number;
}
export interface TotalContrats {
  contractualises: number;
}

/** Réponse d'un PATCH intercepté par le workflow de demande (§10). */
export interface ReponseDemandeCreee {
  demandeCreee: true;
  demandes: DemandeModification[];
  nombreAttributs: number;
  /**
   * Attributs appliqués sans demande parce que leur régime de gouvernance est
   * DIRECT (voir ParametreGouvernance) — le frontend doit pouvoir dire à
   * l'utilisateur ce qui a été enregistré tout de suite et ce qui attend un
   * examen.
   */
  attributsAppliques: string[];
}

export interface LigneHistorique {
  id: string;
  action: TypeActionAudit;
  entiteSource: string;
  horodatage: Date;
  utilisateur: { id: string; email: string; nomComplet: string } | null;
  champsModifies: string[];
  anciennesValeurs: Record<string, unknown> | null;
  nouvellesValeurs: Record<string, unknown> | null;
}

@Injectable()
export class AscpService {
  constructor(
    @InjectRepository(Ascp)
    private readonly repo: Repository<Ascp>,
    @InjectRepository(CategorieAscp)
    private readonly categorieRepo: Repository<CategorieAscp>,
    @InjectRepository(ParcoursFormation)
    private readonly parcoursRepo: Repository<ParcoursFormation>,
    @InjectRepository(Activite)
    private readonly activiteRepo: Repository<Activite>,
    @InjectRepository(Supervision)
    private readonly supervisionRepo: Repository<Supervision>,
    @InjectRepository(Contrat)
    private readonly contratRepo: Repository<Contrat>,
    @InjectRepository(DifficulteRencontree)
    private readonly difficulteRepo: Repository<DifficulteRencontree>,
    @InjectRepository(ZoneIntervention)
    private readonly zoneRepo: Repository<ZoneIntervention>,
    @InjectRepository(DotationRessource)
    private readonly dotationRepo: Repository<DotationRessource>,
    @InjectRepository(BesoinRenforcement)
    private readonly besoinRepo: Repository<BesoinRenforcement>,
    @InjectRepository(AscpAuditLog)
    private readonly auditRepo: Repository<AscpAuditLog>,
    @InjectRepository(Role)
    private readonly roleRepo: Repository<Role>,
    private readonly perimetres: PerimetreService,
    private readonly demandesService: DemandesModificationService,
    private readonly parametres: GouvernanceParametresService,
    private readonly formulaire: FormulaireService,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly i18n: I18nService,
  ) {}

  // ---------------------------------------------------------------------
  // Création
  // ---------------------------------------------------------------------

  async create(
    dto: CreateAscpDto,
    creeParId: string,
    options: { sansChampsObligatoires?: boolean } = {},
  ): Promise<Ascp> {
    const lang = I18nContext.current()?.lang;

    // Rejeu d'une création hors ligne dont la réponse s'est perdue : on rend la
    // fiche déjà créée. À faire avant le contrôle de CNI, sinon le rejeu se
    // heurterait à la fiche qu'il a lui-même créée.
    if (dto.clientRef) {
      const deja = await this.rejeuDeCreation(dto.clientRef, creeParId, lang);
      if (deja) return deja;
    }

    if (dto.numeroCNI) {
      const exists = await this.repo.findOne({
        where: { numeroCNI: dto.numeroCNI },
      });
      if (exists)
        throw new ConflictException(
          this.i18n.t('ascp.cniDejaEnregistre', { lang }),
        );
    }

    await this.controlerChampsBase(dto, !options.sansChampsObligatoires);
    const champs = this.champsScalairesSansGeometrie(dto);
    const points = this.extraireGeometries(dto);
    const personnalises = await this.preparerChampsPersonnalises(
      dto.champsPersonnalises ?? {},
      {},
      !options.sansChampsObligatoires,
      undefined,
      await this.contexteDesConditions(dto),
    );
    champs.champsPersonnalises = personnalises.valeurs;
    champs.versionFormulaire = personnalises.version;

    return this.creerFiche(dto, champs, points, creeParId).catch(
      async (erreur) => {
        // Deux rejeux simultanés : le second échoue sur l'index unique de
        // `clientRef`. La fiche existe, c'est le résultat attendu.
        if (dto.clientRef && (erreur as { code?: string }).code === '23505') {
          const deja = await this.rejeuDeCreation(
            dto.clientRef,
            creeParId,
            lang,
          );
          if (deja) return deja;
        }
        throw erreur;
      },
    );
  }

  /**
   * Contrôle la fiche contre les réglages des champs de base : obligatoires à la
   * création, valeurs de liste (une valeur inchangée reste acceptée), précision
   * d'un « Autres ». Nettoie la précision devenue sans objet.
   */
  private async controlerChampsBase(
    dto: CreateAscpDto | UpdateAscpDto,
    creation: boolean,
    ascp?: Ascp,
  ): Promise<void> {
    const { base } = await this.formulaire.lire();
    if (!base.length) return;

    // Valeurs enregistrées des champs à liste : une saisie libre ancienne, restée telle quelle, reste valable.
    const avecListe = base.filter((b) => b.options?.length);
    const actuelles = ascp
      ? await this.valeursEnregistrees(
          ascp,
          CHAMPS_BASE.filter((c) => avecListe.some((b) => b.cle === c.cle)).map(
            (c) => c.chemin,
          ),
        )
      : {};

    const erreurs = await this.formulaire.verifierChampsBase(
      dto,
      creation,
      actuelles,
    );
    if (erreurs.length)
      throw new BadRequestException({
        message: erreurs.map((e) => `${e.cle} : ${e.message}`),
        champsBase: erreurs,
      });

    // La précision n'a de sens que pour une valeur « Autres » ; sinon elle est effacée.
    const organisation = dto.contrat?.organisationContractuelle;
    if (dto.contrat && organisation !== undefined) {
      const attendue = await this.formulaire.precisionAttendue(
        'contrat_organisationContractuelle',
        organisation,
      );
      if (!attendue)
        (
          dto.contrat as { organisationAutrePrecision?: string | null }
        ).organisationAutrePrecision = null;
    }
  }

  /**
   * Valeurs enregistrées d'une fiche aux chemins demandés (`telephone`,
   * `contrat.typeContrat`…). Les collections (contrat, supervision) se lisent
   * dans leur ligne la plus récente.
   */
  private async valeursEnregistrees(
    ascp: Ascp,
    chemins: string[],
  ): Promise<Record<string, unknown>> {
    const contrat = chemins.some((c) => c.startsWith('contrat.'))
      ? await this.contratRepo.findOne({
          where: { ascpId: ascp.id },
          order: { debutPriseEnCharge: 'DESC' },
        })
      : null;
    const supervision = chemins.some((c) => c.startsWith('supervision.'))
      ? await this.supervisionRepo.findOne({
          where: { ascpId: ascp.id },
          order: { dateDerniereSupervision: 'DESC' },
        })
      : null;
    const resultat: Record<string, unknown> = {};
    for (const chemin of chemins) {
      resultat[chemin] = chemin.startsWith('contrat.')
        ? valeurAuChemin({ contrat }, chemin)
        : chemin.startsWith('supervision.')
          ? valeurAuChemin({ supervision }, chemin)
          : valeurAuChemin(ascp, chemin);
    }
    return resultat;
  }

  /**
   * Valeur actuelle des champs de base qui commandent l'affichage de champs
   * personnalisés (« type de contrat »), clé du champ → valeur : celle que la
   * demande apporte, à défaut celle de la fiche.
   */
  private async contexteDesConditions(
    corps: object,
    ascp?: Ascp,
  ): Promise<Record<string, unknown>> {
    const cles = await this.formulaire.clesBaseDesConditions();
    if (!cles.length) return {};
    const defs = cles.map((c) => CHAMP_BASE_PAR_CLE.get(c)!);
    const enregistrees = ascp
      ? await this.valeursEnregistrees(
          ascp,
          defs.map((d) => d.chemin),
        )
      : {};
    const contexte: Record<string, unknown> = {};
    for (const d of defs) {
      const envoyee = valeurAuChemin(corps, d.chemin);
      const v = envoyee !== undefined ? envoyee : enregistrees[d.chemin];
      if (v !== undefined && v !== null) contexte[d.cle] = v;
    }
    return contexte;
  }

  /**
   * Valide les champs personnalisés envoyés contre le formulaire en vigueur et
   * renvoie l'état final à enregistrer. `obligatoires` : à la création, tout
   * champ obligatoire affiché doit être renseigné ; l'import des agents d'un
   * fichier source en est dispensé (il ne peut pas connaître des champs
   * ajoutés après coup). Refuse avec la liste des champs fautifs.
   */
  private async preparerChampsPersonnalises(
    envoyes: Record<string, unknown>,
    existants: Record<string, unknown>,
    creation: boolean,
    ficheId?: string,
    contexteBase: Record<string, unknown> = {},
  ): Promise<{ valeurs: Record<string, unknown>; version: number }> {
    const definitions = await this.formulaire.definitions();
    const resultat = validerChampsPersonnalises(
      definitions,
      envoyes,
      existants,
      creation,
      contexteBase,
    );
    const erreurs = [
      ...resultat.erreurs,
      ...(await this.formulaire.verifierUnicite(
        definitions,
        resultat.valeurs,
        ficheId,
      )),
    ];
    if (erreurs.length)
      throw new BadRequestException({
        message: erreurs.map((e) => `${e.cle} : ${e.message}`),
        champsPersonnalises: erreurs,
      });
    return {
      valeurs: fusionnerValeurs(existants, resultat.valeurs),
      version: await this.formulaire.versionCourante(),
    };
  }

  /** Fiche déjà créée sous ce `clientRef` — à condition que ce soit par le même utilisateur. */
  private async rejeuDeCreation(
    clientRef: string,
    creeParId: string,
    lang: string | undefined,
  ): Promise<Ascp | null> {
    const deja = await this.repo.findOne({ where: { clientRef } });
    if (!deja) return null;
    if (deja.creeParId !== creeParId)
      throw new ConflictException(
        this.i18n.t('ascp.clientRefUtilise', { lang }),
      );
    return deja;
  }

  private creerFiche(
    dto: CreateAscpDto,
    champs: Partial<Ascp>,
    points: { colonne: string; point: PointDto }[],
    creeParId: string,
  ): Promise<Ascp> {
    return this.dataSource.transaction(async (manager) => {
      // Identifiant unique national (§10) : la séquence Postgres est lue
      // *dans* la transaction et avant le premier save(), pour que l'INSERT
      // porte déjà le code. Le générer après coup imposait un second save()
      // et produisait donc deux lignes d'audit par création (une CREATION
      // avec codeAscp null, puis une MODIFICATION) — l'instantané initial de
      // l'historique était incomplet par construction.
      const codeAscp = await this.genererCodeAscp(manager);

      const ascp = manager.create(Ascp, { ...champs, codeAscp, creeParId });
      await manager.save(ascp);

      await this.ecrireCollections(manager, ascp.id, dto, false);
      await this.ecrireGeometries(manager, ascp.id, points);

      return ascp;
    });
  }

  private async genererCodeAscp(manager: EntityManager): Promise<string> {
    const [{ nextval }] = await manager.query<{ nextval: string }[]>(
      "SELECT nextval('ascp_code_seq')::text AS nextval",
    );
    const annee = new Date().getFullYear();
    // Préfixe « ASC » : ASCp est une catégorie d'agent, pas le nom du registre.
    return `ASC-${annee}-${nextval.padStart(6, '0')}`;
  }

  // ---------------------------------------------------------------------
  // Lecture
  // ---------------------------------------------------------------------

  /**
   * Écritures (§10) : le périmètre borne aussi ce qu'on modifie, valide ou
   * crée. Une fiche hors périmètre répond comme une fiche inexistante ; une
   * cible (nouvelle adresse) hors périmètre est refusée explicitement, sinon un
   * utilisateur borné pourrait « exporter » une fiche vers une autre région.
   */
  async verifierEcriture(
    id: string,
    utilisateur: AuthenticatedUser,
    nouvelleAdresse?: object | null,
  ): Promise<void> {
    const perimetre = await this.perimetres.de(utilisateur);
    if (perimetre === null) return;
    const lang = I18nContext.current()?.lang;
    const fiche = await this.findOne(id);
    if (!(await this.perimetres.autorise(fiche.adresse, perimetre)))
      throw new NotFoundException(this.i18n.t('ascp.introuvable', { lang }));
    if (nouvelleAdresse && Object.keys(nouvelleAdresse).length) {
      const cible = { ...fiche.adresse, ...nouvelleAdresse };
      if (!(await this.perimetres.autorise(cible, perimetre)))
        throw new ForbiddenException(
          this.i18n.t('ascp.horsPerimetre', { lang }),
        );
    }
  }

  async verifierCreation(
    dto: CreateAscpDto,
    utilisateur: AuthenticatedUser,
  ): Promise<void> {
    const perimetre = await this.perimetres.de(utilisateur);
    if (perimetre === null) return;
    if (!(await this.perimetres.autorise(dto.adresse ?? null, perimetre))) {
      const lang = I18nContext.current()?.lang;
      throw new ForbiddenException(this.i18n.t('ascp.horsPerimetre', { lang }));
    }
  }

  private readonly cacheTotaux = new CacheCourt<number>(60_000);
  private readonly cacheFacettes = new CacheCourt<
    Awaited<ReturnType<AscpService['calculerFacettes']>>
  >(60_000);

  async findAll(query: QueryAscpDto, utilisateur?: AuthenticatedUser) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const perimetre = await this.perimetres.de(utilisateur);
    const qb = this.repo.createQueryBuilder('a');
    appliquerFiltresListe(qb, query);
    appliquerPerimetre(qb, perimetre);
    // Le total ne dépend ni de la page ni du tri : on le garde une minute pour ne pas recompter tout le registre à
    // chaque page, ni pour chaque utilisateur qui ouvre la même liste.
    const comptage = qb.clone();
    appliquerTri(qb, query);
    // offset/limit (et non skip/take) : la requête n'a aucune jointure, les
    // filtres relationnels passent par EXISTS.
    qb.offset((page - 1) * limit).limit(limit);

    const {
      page: _p,
      limit: _l,
      tri: _t,
      sortBy: _sb,
      sortOrder: _so,
      ...filtres
    } = query;
    const [data, total] = await Promise.all([
      qb.getMany(),
      this.cacheTotaux.obtenir(JSON.stringify({ filtres, perimetre }), () =>
        comptage.getCount(),
      ),
    ]);

    const masquer = await this.doitMasquerChampsSensibles(utilisateur);

    return {
      data: data.map((a) => this.masquerEntite(a, masquer)),
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
    };
  }

  /**
   * Téléchargement incrémental pour la copie locale hors ligne : les fiches
   * (avec leurs collections, dans la forme de `findOneDetail`) modifiées depuis
   * le curseur, par ordre stable (horodatage, id). Les fiches absorbées par une
   * fusion sont renvoyées aussi, avec `fusionneVersId` : c'est ce qui permet à
   * l'appareil de les retirer de sa copie.
   *
   * L'horodatage est manipulé comme texte (`ts`) et jamais converti en Date :
   * la colonne est un `timestamp` sans fuseau, un aller-retour par JS la
   * décalerait du fuseau du serveur. Il est tronqué à la milliseconde, sans
   * quoi une ligne dont la microseconde dépasse celle du curseur serait
   * renvoyée indéfiniment.
   */
  async synchro(query: QuerySyncDto, utilisateur?: AuthenticatedUser) {
    const limit = query.limit ?? 100;
    const horodatage = `date_trunc('milliseconds', a."updatedAt")`;

    const qb = this.repo
      .createQueryBuilder('a')
      .select('a.id', 'id')
      .addSelect(`to_char(${horodatage}, 'YYYY-MM-DD"T"HH24:MI:SS.MS')`, 'ts')
      .orderBy(horodatage, 'ASC')
      .addOrderBy('a.id', 'ASC')
      .limit(limit + 1);
    appliquerFiltresGeo(qb, query);
    appliquerPerimetre(qb, await this.perimetres.de(utilisateur));

    if (query.cursor) {
      const [ts, id] = query.cursor.split('|');
      qb.andWhere(
        `(${horodatage} > CAST(:curseurTs AS timestamp) OR (${horodatage} = CAST(:curseurTs AS timestamp) AND a.id > :curseurId))`,
        { curseurTs: ts, curseurId: id },
      );
    } else if (query.since) {
      // Recouvrement de 2 minutes : une transaction longue peut valider après
      // une plus récente. Le rejeu côté client est idempotent (upsert par id).
      const [ts] = query.since.split('|');
      qb.andWhere(
        `${horodatage} >= CAST(:depuisTs AS timestamp) - interval '2 minutes'`,
        { depuisTs: ts },
      );
    }

    const lignes = await qb.getRawMany<{ id: string; ts: string }>();
    const aSuivre = lignes.length > limit;
    const page = aSuivre ? lignes.slice(0, limit) : lignes;

    const ascps = page.length
      ? await this.repo.find({
          where: { id: In(page.map((l) => l.id)) },
          relations: ['structureRattachementActuelle'],
        })
      : [];
    const parId = new Map(ascps.map((a) => [a.id, a]));
    const ordonnees = page
      .map((l) => parId.get(l.id))
      .filter((a): a is Ascp => !!a);

    const masquer = await this.doitMasquerChampsSensibles(utilisateur);
    const derniere = page[page.length - 1];
    const curseur = derniere ? `${derniere.ts}|${derniere.id}` : null;
    return {
      data: (await this.detailsPour(ordonnees)).map((d) =>
        this.masquerEntite(d, masquer),
      ),
      // Page suivante à demander, ou null quand tout est reçu.
      next: aSuivre ? curseur : null,
      // Fin de la synchronisation : à mémoriser pour la prochaine reprise.
      curseurFinal: curseur,
      heureServeur: new Date().toISOString(),
    };
  }

  /**
   * Forme `findOneDetail` pour un lot de fiches, en une requête par
   * collection au lieu de neuf par fiche. Dupliqué volontairement plutôt que
   * partagé : `findOneDetail` sert la fiche détail en production et ne doit
   * pas bouger pour les besoins de la synchronisation.
   */
  private async detailsPour(ascps: Ascp[]) {
    if (!ascps.length) return [];
    const ids = ascps.map((a) => a.id);
    const [
      categories,
      parcours,
      activites,
      supervisions,
      contrats,
      difficultes,
      zones,
      dotations,
      besoins,
    ] = await Promise.all([
      this.categorieRepo.find({
        where: { ascpId: In(ids) },
        order: { anneeDebut: 'ASC' },
      }),
      this.parcoursRepo.find({
        where: { ascpId: In(ids) },
        relations: ['validations', 'validations.moduleFormation'],
      }),
      this.activiteRepo.find({
        where: { ascpId: In(ids) },
        order: { periode: 'DESC' },
      }),
      this.supervisionRepo.find({
        where: { ascpId: In(ids) },
        order: { dateDerniereSupervision: 'DESC' },
      }),
      this.contratRepo.find({
        where: { ascpId: In(ids) },
        order: { debutPriseEnCharge: 'DESC' },
      }),
      this.difficulteRepo.find({ where: { ascpId: In(ids) } }),
      this.zoneRepo.find({
        where: { ascpId: In(ids) },
        relations: ['localite'],
      }),
      this.dotationRepo.find({
        where: { ascpId: In(ids) },
        relations: ['ressource'],
      }),
      this.besoinRepo.find({
        where: { ascpId: In(ids) },
        relations: ['moduleFormation'],
      }),
    ]);

    const parAscp = <T extends { ascpId: string }>(lignes: T[]) => {
      const m = new Map<string, T[]>();
      for (const l of lignes) m.set(l.ascpId, [...(m.get(l.ascpId) ?? []), l]);
      return (id: string) => m.get(id) ?? [];
    };
    const cat = parAscp(categories);
    const act = parAscp(activites);
    const sup = parAscp(supervisions);
    const con = parAscp(contrats);
    const dif = parAscp(difficultes);
    const zon = parAscp(zones);
    const dot = parAscp(dotations);
    const bes = parAscp(besoins);

    return ascps.map((a) => ({
      ...a,
      categories: cat(a.id),
      parcoursFormation: parcours.find((p) => p.ascpId === a.id) ?? null,
      activites: act(a.id),
      supervisions: sup(a.id),
      contrats: con(a.id),
      difficultes: dif(a.id),
      zonesIntervention: zon(a.id),
      dotations: dot(a.id),
      besoinsRenforcement: bes(a.id),
    }));
  }

  /**
   * Valeurs distinctes présentes dans les fiches pour chaque niveau
   * géographique, restreintes aux niveaux supérieurs déjà choisis : alimente
   * les listes en cascade du filtre avancé sans proposer de valeur qui ne
   * renverrait aucun ASCp.
   */
  async facettes(filtres: FiltresGeoDto, utilisateur?: AuthenticatedUser) {
    const perimetre = await this.perimetres.de(utilisateur);
    // Six requêtes de valeurs distinctes sur tout le registre, redemandées à chaque ouverture des filtres : une minute de cache.
    return this.cacheFacettes.obtenir(
      JSON.stringify({ filtres, perimetre }),
      () => this.calculerFacettes(filtres, perimetre),
    );
  }

  async calculerFacettes(filtres: FiltresGeoDto, perimetre: PerimetreGeo) {
    const parents: Record<NiveauGeo, NiveauGeo[]> = {
      region: [],
      departement: ['region'],
      district: ['region', 'departement'],
      arrondissement: ['region', 'departement'],
      commune: ['region', 'departement', 'arrondissement'],
      aireSante: ['region', 'departement', 'district'],
    };

    const valeursDe = async (niveau: NiveauGeo): Promise<string[]> => {
      const qb = this.repo
        .createQueryBuilder('a')
        .select(`DISTINCT ${COLONNES_GEO[niveau]}`, 'valeur')
        .where('a.fusionneVersId IS NULL')
        .andWhere(`${COLONNES_GEO[niveau]} IS NOT NULL`)
        .orderBy('valeur', 'ASC');
      appliquerFiltresGeo(
        qb,
        Object.fromEntries(parents[niveau].map((p) => [p, filtres[p]])),
      );
      appliquerPerimetre(qb, perimetre);
      const lignes = await qb.getRawMany<{ valeur: string }>();
      return lignes.map((l) => l.valeur);
    };

    const [
      regions,
      departements,
      districts,
      arrondissements,
      communes,
      airesSante,
    ] = await Promise.all(NIVEAUX_GEO.map(valeursDe));
    return {
      regions,
      departements,
      districts,
      arrondissements,
      communes,
      airesSante,
    };
  }

  /**
   * Applique le masquage à une fiche entière, embedded compris. Sans cela, le
   * masquage ne protégeait que l'historique : la fiche et la liste servaient
   * les mêmes colonnes en clair, sous la même permission ASCP_READ. Le §10
   * exige de « protéger les données personnelles ASC par contrôle d'accès fin
   * et masquage de champs sensibles » — pas seulement dans le journal.
   */
  private masquerEntite<T extends object>(entite: T, masquer: boolean): T {
    if (!masquer) return entite;
    const copie = { ...entite } as Record<string, unknown>;
    for (const cle of Object.keys(copie)) {
      if (CHAMPS_SENSIBLES.has(cle)) copie[cle] = MASQUE;
    }
    return copie as T;
  }

  async findOne(id: string): Promise<Ascp> {
    const lang = I18nContext.current()?.lang;
    const ascp = await this.repo.findOne({
      where: { id },
      relations: ['structureRattachementActuelle'],
    });
    if (!ascp)
      throw new NotFoundException(this.i18n.t('ascp.introuvable', { lang }));
    return ascp;
  }

  /**
   * Fichier d'une photo, pour qui peut lire au moins une fiche qui la référence. Une photo hors périmètre, sans fiche
   * ou au nom invalide donne la même réponse « introuvable ».
   */
  async cheminPhoto(
    nom: string,
    utilisateur: AuthenticatedUser,
  ): Promise<string> {
    const introuvable = () =>
      new NotFoundException(
        this.i18n.t('ascp.introuvable', { lang: I18nContext.current()?.lang }),
      );
    if (!NOM_PHOTO.test(nom)) throw introuvable();
    const fiches = await this.repo.find({
      where: { photoUrl: `/uploads/ascp-photos/${nom}` },
    });
    const perimetre = await this.perimetres.de(utilisateur);
    for (const fiche of fiches) {
      if (
        perimetre === null ||
        (await this.perimetres.autorise(fiche.adresse, perimetre))
      )
        return join(process.cwd(), 'uploads', 'ascp-photos', nom);
    }
    throw introuvable();
  }

  async findOneDetail(
    id: string,
    utilisateur?: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    const lang = I18nContext.current()?.lang;
    const ascp = await this.repo.findOne({
      where: { id },
      relations: ['structureRattachementActuelle'],
    });
    // Hors périmètre : même réponse qu'une fiche inexistante, pour ne pas
    // révéler son existence.
    if (
      !ascp ||
      !(await this.perimetres.autorise(
        ascp.adresse,
        await this.perimetres.de(utilisateur),
      ))
    )
      throw new NotFoundException(this.i18n.t('ascp.introuvable', { lang }));

    const [
      categories,
      parcoursFormation,
      activites,
      supervisions,
      contrats,
      difficultes,
      zonesIntervention,
      dotations,
      besoinsRenforcement,
    ] = await Promise.all([
      this.categorieRepo.find({
        where: { ascpId: id },
        order: { anneeDebut: 'ASC' },
      }),
      this.parcoursRepo.findOne({
        where: { ascpId: id },
        relations: ['validations', 'validations.moduleFormation'],
      }),
      this.activiteRepo.find({
        where: { ascpId: id },
        order: { periode: 'DESC' },
      }),
      this.supervisionRepo.find({
        where: { ascpId: id },
        order: { dateDerniereSupervision: 'DESC' },
      }),
      this.contratRepo.find({
        where: { ascpId: id },
        order: { debutPriseEnCharge: 'DESC' },
      }),
      this.difficulteRepo.find({ where: { ascpId: id } }),
      this.zoneRepo.find({ where: { ascpId: id }, relations: ['localite'] }),
      // §9 champs 48-49 et 57 : la fiche détail doit restituer les dotations
      // et les modules souhaités avec leurs libellés, pas seulement les ids.
      this.dotationRepo.find({
        where: { ascpId: id },
        relations: ['ressource'],
      }),
      this.besoinRepo.find({
        where: { ascpId: id },
        relations: ['moduleFormation'],
      }),
    ]);

    const detail = {
      ...ascp,
      categories,
      parcoursFormation,
      activites,
      supervisions,
      contrats,
      difficultes,
      zonesIntervention,
      dotations,
      besoinsRenforcement,
    };

    return this.masquerEntite(
      detail,
      await this.doitMasquerChampsSensibles(utilisateur),
    );
  }

  /**
   * Historique complet d'une fiche (§10 — Gestion des ASC, obligatoire :
   * « conserver l'historique complet des modifications d'un profil ASC »).
   *
   * Protégé par ASCP_READ et non par AUDIT_READ : l'onglet « Historique » de
   * la fiche détail fait partie de la consultation d'une fiche, et le §10
   * range cette exigence sous « Gestion des ASC », pas sous l'audit
   * technique. AUDIT_READ reste la permission du journal transverse
   * (GET /audit), qui couvre toutes les entités et tous les utilisateurs.
   *
   * `champsModifies` est calculé ici (diff anciennes/nouvelles valeurs) pour
   * que le frontend affiche un résumé sans refaire le calcul.
   */
  async historique(
    id: string,
    query: QueryHistoriqueDto,
    utilisateur: AuthenticatedUser,
  ) {
    const fiche = await this.findOne(id);
    if (
      !(await this.perimetres.autorise(
        fiche.adresse,
        await this.perimetres.de(utilisateur),
      ))
    )
      throw new NotFoundException(
        this.i18n.t('ascp.introuvable', { lang: I18nContext.current()?.lang }),
      );

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const [lignes, total] = await this.auditRepo.findAndCount({
      where: { ascpId: id },
      relations: ['utilisateur'],
      order: { horodatage: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    const masquer = await this.doitMasquerChampsSensibles(utilisateur);

    const data: LigneHistorique[] = lignes.map((ligne) => {
      const anciennes = this.filtrerChampsSensibles(
        ligne.anciennesValeurs,
        masquer,
      );
      const nouvelles = this.filtrerChampsSensibles(
        ligne.nouvellesValeurs,
        masquer,
      );
      return {
        id: ligne.id,
        action: ligne.action,
        entiteSource: ligne.entiteSource,
        horodatage: ligne.horodatage,
        utilisateur: ligne.utilisateur
          ? {
              id: ligne.utilisateur.id,
              email: ligne.utilisateur.email,
              nomComplet:
                `${ligne.utilisateur.prenom ?? ''} ${ligne.utilisateur.nom ?? ''}`.trim(),
            }
          : null,
        champsModifies: this.diffChamps(anciennes, nouvelles),
        anciennesValeurs: anciennes,
        nouvellesValeurs: nouvelles,
      };
    });

    return { data, total, page, limit, pages: Math.ceil(total / limit) };
  }

  /** Clés dont la valeur change entre les deux instantanés. */
  private diffChamps(
    avant: Record<string, unknown> | null,
    apres: Record<string, unknown> | null,
  ): string[] {
    if (!avant) return apres ? Object.keys(apres) : [];
    if (!apres) return Object.keys(avant);

    const cles = new Set([...Object.keys(avant), ...Object.keys(apres)]);
    return [...cles].filter(
      (cle) => JSON.stringify(avant[cle]) !== JSON.stringify(apres[cle]),
    );
  }

  private filtrerChampsSensibles(
    valeurs: Record<string, unknown> | null,
    masquer: boolean,
  ): Record<string, unknown> | null {
    if (!valeurs || !masquer) return valeurs;
    const filtre: Record<string, unknown> = {};
    for (const [cle, valeur] of Object.entries(valeurs)) {
      filtre[cle] = CHAMPS_SENSIBLES.has(cle) ? MASQUE : valeur;
    }
    return filtre;
  }

  /**
   * Le drapeau est porté par le rôle en base (Role.masquageChampsSensibles),
   * pas par le catalogue statique : les rôles sont créables depuis
   * l'administration. Un utilisateur qui cumule un rôle masquant et un rôle
   * non masquant (cas prévu par le seed) voit les champs en clair — le
   * masquage ne s'applique que si *tous* ses rôles le demandent.
   */
  private async doitMasquerChampsSensibles(
    utilisateur?: AuthenticatedUser,
  ): Promise<boolean> {
    const codes = utilisateur?.roleCodes ?? [];
    if (!codes.length) return true;
    const roles = await this.roleRepo.find({ where: { code: In(codes) } });
    if (!roles.length) return true;
    return roles.every((role) => role.masquageChampsSensibles);
  }

  // ---------------------------------------------------------------------
  // Mise à jour
  // ---------------------------------------------------------------------

  private verifierVersion(
    baseUpdatedAt: string | undefined,
    updatedAt: Date,
    lang: string | undefined,
  ): void {
    if (
      baseUpdatedAt &&
      new Date(baseUpdatedAt).getTime() !== updatedAt.getTime()
    ) {
      throw new ConflictException({
        code: 'CONFLIT_VERSION',
        message: this.i18n.t('ascp.conflitVersion', { lang }),
        updatedAt,
      });
    }
  }

  /**
   * Met à jour une fiche — ou, si elle est déjà validée, transforme la
   * demande en `DemandeModification` (§10 — Workflow).
   *
   * Contrat de mise à jour des collections : **remplacement complet, par
   * collection, et seulement si la clé est présente dans le DTO**. Une clé
   * absente signifie « ne touche pas à cette collection » ; une clé présente
   * signifie « la liste fournie fait désormais foi » (un tableau vide vide
   * donc la collection). Ce contrat évite d'avoir à exposer des endpoints
   * d'ajout/suppression ligne à ligne pour un formulaire qui est saisi et
   * soumis d'un bloc (§9 sections I à V).
   *
   * `valideParId` n'est volontairement plus touché ici : l'écraser avec
   * l'auteur de la modification falsifiait le « validé par » de la fiche. La
   * traçabilité de qui a modifié quoi est assurée par le journal d'audit.
   */
  async update(
    id: string,
    dto: UpdateAscpDto,
    utilisateurId: string,
  ): Promise<Ascp | ReponseDemandeCreee> {
    const lang = I18nContext.current()?.lang;
    const ascp = await this.findOne(id);

    // Concurrence optimiste (saisie hors ligne) : la modification repose sur la
    // version lue par l'appareil. Si la fiche a bougé depuis, on refuse plutôt
    // que d'écraser le travail d'un autre agent ; le client arbitre.
    this.verifierVersion(dto.baseUpdatedAt, ascp.updatedAt, lang);

    await this.controlerChampsBase(dto, false, ascp);

    // Champs personnalisés : validés contre le formulaire, et appliqués sans demande même
    // sur une fiche validée (journal d'audit à l'appui) — sinon un champ ajouté après coup
    // ne pourrait jamais être renseigné pour les agents déjà validés, c'est-à-dire presque
    // tous après la reprise.
    // Revalidés aussi quand un champ de base qui en commande l'affichage change (le type de
    // contrat passe de temporaire à permanent : la durée n'a plus lieu d'être et s'efface).
    const clesBase = await this.formulaire.clesBaseDesConditions();
    const baseModifiee = clesBase.some((cle) => {
      const d = CHAMP_BASE_PAR_CLE.get(cle);
      return d ? valeurAuChemin(dto, d.chemin) !== undefined : false;
    });
    const personnalises =
      dto.champsPersonnalises !== undefined || baseModifiee
        ? await this.preparerChampsPersonnalises(
            dto.champsPersonnalises ?? {},
            ascp.champsPersonnalises ?? {},
            false,
            ascp.id,
            await this.contexteDesConditions(dto, ascp),
          )
        : null;

    if (ascp.valide) {
      const autres = Object.keys(dto).filter(
        (cle) =>
          dto[cle as keyof UpdateAscpDto] !== undefined &&
          !(CLES_WORKFLOW as readonly string[]).includes(cle),
      );
      const reponse = autres.length
        ? await this.soumettreDemandes(ascp, dto, utilisateurId)
        : null;
      if (personnalises) {
        ascp.champsPersonnalises = personnalises.valeurs;
        ascp.versionFormulaire = personnalises.version;
        await this.repo.save(ascp);
        reponse?.attributsAppliques.push('champsPersonnalises');
      }
      return reponse ?? ascp;
    }

    if (dto.numeroCNI && dto.numeroCNI !== ascp.numeroCNI) {
      const exists = await this.repo.findOne({
        where: { numeroCNI: dto.numeroCNI },
      });
      if (exists)
        throw new ConflictException(
          this.i18n.t('ascp.cniDejaEnregistre', { lang }),
        );
    }

    const champs = this.champsScalairesSansGeometrie(dto);
    const points = this.extraireGeometries(dto);

    return this.dataSource.transaction(async (manager) => {
      // Second contrôle sous verrou de ligne : le premier, hors transaction, ne
      // protège pas de deux enregistrements simultanés partis de la même version.
      const verrouillee = await manager.findOne(Ascp, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (verrouillee)
        this.verifierVersion(dto.baseUpdatedAt, verrouillee.updatedAt, lang);

      // Les embedded (adresse, backgroundProfessionnel) sont fusionnés et non
      // remplacés : un PATCH { adresse: { region } } ne doit pas effacer le
      // quartier ni la géolocalisation déjà enregistrés.
      const { adresse, backgroundProfessionnel, ...racine } = champs;
      Object.assign(ascp, racine);
      if (adresse) ascp.adresse = { ...ascp.adresse, ...adresse };
      if (backgroundProfessionnel)
        ascp.backgroundProfessionnel = {
          ...ascp.backgroundProfessionnel,
          ...backgroundProfessionnel,
        };

      if (personnalises) {
        ascp.champsPersonnalises = personnalises.valeurs;
        ascp.versionFormulaire = personnalises.version;
      }

      await manager.save(ascp);
      await this.ecrireCollections(manager, ascp.id, dto, true);
      await this.ecrireGeometries(manager, ascp.id, points);

      // Un changement limité aux collections ou au GPS ne modifie aucune
      // colonne de `ascp` : TypeORM ne rafraîchit pas `updatedAt`, et la
      // détection de conflit ne verrait jamais passer cette modification.
      if (
        CLES_COLLECTIONS.some((cle) => dto[cle] !== undefined) ||
        points.length
      ) {
        const [lignes] = await manager.query<[{ updatedAt: Date }[], number]>(
          `UPDATE "ascp" SET "updatedAt" = now() WHERE "id" = $1 RETURNING "updatedAt"`,
          [ascp.id],
        );
        if (lignes[0]) ascp.updatedAt = lignes[0].updatedAt;
      }

      return ascp;
    });
  }

  /**
   * Fiche validée : le PATCH ne s'applique pas, il produit une demande par
   * attribut scalaire réellement modifié (§10 — « examiner, accepter ou
   * refuser les demandes soumises, et ce jusqu'au niveau des attributs »).
   */
  private async soumettreDemandes(
    ascp: Ascp,
    dto: UpdateAscpDto,
    utilisateurId: string,
  ): Promise<ReponseDemandeCreee> {
    const lang = I18nContext.current()?.lang;
    const collectionsVisees = CLES_COLLECTIONS.filter(
      (cle) => dto[cle] !== undefined,
    );
    if (collectionsVisees.length) {
      throw new BadRequestException(
        this.i18n.t('ascp.collectionsNonSupportees', {
          lang,
          args: { collections: collectionsVisees.join(', ') },
        }),
      );
    }
    if (this.extraireGeometries(dto).length) {
      throw new BadRequestException(
        this.i18n.t('ascp.geometriesNonSupportees', { lang }),
      );
    }

    const changements = this.detecterChangementsScalaires(ascp, dto);

    // Le régime de chaque attribut est paramétré par le MINSANTE, pas figé
    // ici : ceux déclarés DIRECT s'appliquent immédiatement même sur une fiche
    // validée (typiquement le statut fonctionnel, §9 champ 58, si l'on veut
    // que les équipes terrain le mettent à jour sans attendre un examen), les
    // autres deviennent des demandes.
    const aAppliquer: ChangementAttribut[] = [];
    const aSoumettre: ChangementAttribut[] = [];
    for (const changement of changements) {
      const mode = await this.parametres.modeDe(
        EntiteCible.ASCP,
        changement.attribut,
      );
      if (mode === ModeGouvernance.DIRECT) aAppliquer.push(changement);
      else aSoumettre.push(changement);
    }

    if (aAppliquer.length) {
      await this.appliquerDirectement(ascp, aAppliquer);
    }

    const demandes = await this.demandesService.creerLot(
      EntiteCible.ASCP,
      ascp.id,
      aSoumettre,
      utilisateurId,
      dto.motif,
      dto.dateValiditeTemporelle,
    );

    return {
      demandeCreee: true,
      demandes,
      nombreAttributs: demandes.length,
      attributsAppliques: aAppliquer.map((c) => c.attribut),
    };
  }

  /**
   * Applique sur la fiche les attributs dont le régime de gouvernance est
   * DIRECT, sans passer par une demande. Le journal d'audit conserve la trace
   * (qui/quoi/quand/avant-après), c'est lui qui porte la traçabilité de ces
   * modifications non examinées.
   */
  private async appliquerDirectement(
    ascp: Ascp,
    changements: ChangementAttribut[],
  ): Promise<void> {
    const metadata = this.repo.metadata;
    for (const { attribut, nouvelleValeur } of changements) {
      const colonne = metadata.findColumnWithPropertyPath(attribut);
      if (!colonne) continue;
      colonne.setEntityValue(
        ascp,
        this.demandesService.convertirDepuisTexte(nouvelleValeur, colonne),
      );
    }
    await this.repo.save(ascp);
  }

  /**
   * Compare le DTO à l'état en base, chemin de propriété par chemin de
   * propriété (`nomComplet`, `adresse.region`,
   * `backgroundProfessionnel.niveauScolaire`). Les colonnes tableau
   * (compétences informatiques/linguistiques, §9 champs 39-40) sont
   * rejetées : elles n'ont pas de représentation avant/après en texte
   * exploitable par un examinateur, comme les géométries.
   */
  private detecterChangementsScalaires(
    ascp: Ascp,
    dto: UpdateAscpDto,
  ): ChangementAttribut[] {
    const lang = I18nContext.current()?.lang;
    const champs = this.champsScalairesSansGeometrie(dto);
    const metadata = this.repo.metadata;
    const changements: ChangementAttribut[] = [];

    const chemins: [string, unknown][] = [];
    for (const [cle, valeur] of Object.entries(champs)) {
      if (valeur === undefined) continue;
      if (
        valeur !== null &&
        typeof valeur === 'object' &&
        !Array.isArray(valeur)
      ) {
        for (const [sousCle, sousValeur] of Object.entries(
          valeur as unknown as Record<string, unknown>,
        )) {
          if (sousValeur !== undefined)
            chemins.push([`${cle}.${sousCle}`, sousValeur]);
        }
        continue;
      }
      chemins.push([cle, valeur]);
    }

    for (const [chemin, valeur] of chemins) {
      const colonne = metadata.findColumnWithPropertyPath(chemin);
      if (!colonne) {
        throw new BadRequestException(
          this.i18n.t('ascp.attributInconnu', { lang, args: { chemin } }),
        );
      }
      if (colonne.isArray) {
        throw new BadRequestException(
          this.i18n.t('ascp.attributMultiValue', { lang, args: { chemin } }),
        );
      }

      const ancienne = DemandesModificationService.formaterValeur(
        colonne.getEntityValue(ascp),
      );
      const nouvelle = DemandesModificationService.formaterValeur(valeur) ?? '';
      if (ancienne === nouvelle) continue; // pas de demande sans changement réel

      changements.push({
        attribut: chemin,
        ancienneValeur: ancienne,
        nouvelleValeur: nouvelle,
      });
    }

    return changements;
  }

  // ---------------------------------------------------------------------
  // Cycle de vie (§6.5) — pas de suppression physique
  // ---------------------------------------------------------------------

  /**
   * Les trois méthodes ci-dessous encapsulent leur écriture dans
   * `executerAvecAction` : le subscriber d'audit ne voit qu'un UPDATE SQL et
   * journaliserait sinon une simple MODIFICATION, rendant validation, rejet
   * et changement de statut indiscernables dans l'historique.
   */
  private static readonly ACTION_AUDIT: Record<
    ActionValidation,
    TypeActionAudit
  > = {
    soumettre: TypeActionAudit.SOUMISSION,
    enregistrer: TypeActionAudit.ENREGISTREMENT,
    confirmer: TypeActionAudit.CONFIRMATION,
    valider: TypeActionAudit.VALIDATION,
    rejeter: TypeActionAudit.REJET,
  };

  /**
   * Fait avancer une fiche d'une étape de la chaîne de validation (manuel de
   * gouvernance, POS-01) : soumettre, enregistrer (district), confirmer
   * (région), valider (DOSTS), ou rejeter avec motif. Les règles — états de
   * départ, permission de l'étape — vivent dans validation-workflow.ts ; le
   * périmètre géographique s'applique à chaque étape.
   */
  async transiter(
    id: string,
    action: ActionValidation,
    utilisateur: AuthenticatedUser,
    motif?: string,
  ): Promise<Ascp> {
    const lang = I18nContext.current()?.lang;
    await this.verifierEcriture(id, utilisateur);
    const ascp = await this.findOne(id);
    const decision = decider(
      ascp.statutValidation,
      action,
      new Set(utilisateur.permissionCodes),
    );
    if (!decision.ok) {
      if (decision.raison === 'permission')
        throw new ForbiddenException(
          this.i18n.t('acces.insufficientPermissions', { lang }),
        );
      throw new ConflictException(
        this.i18n.t('ascp.transitionImpossible', {
          lang,
          args: { statut: ascp.statutValidation },
        }),
      );
    }

    ascp.statutValidation = decision.vers;
    ascp.statutDepuis = new Date();
    ascp.valide = decision.vers === StatutValidation.VALIDEE;
    if (action === 'valider') ascp.valideParId = utilisateur.id;
    if (action === 'rejeter') ascp.motifRejet = motif?.trim() ?? null;
    if (action === 'soumettre') ascp.motifRejet = null;

    return executerAvecAction(AscpService.ACTION_AUDIT[action], () =>
      this.repo.save(ascp),
    );
  }

  /**
   * Une fiche en cours d'examen n'est plus modifiable par son auteur : seuls
   * les relecteurs (district, région, central) peuvent la corriger, pour ne pas
   * changer sous leurs yeux ce qu'ils sont en train de valider.
   */
  async verifierModifiable(
    id: string,
    utilisateur: AuthenticatedUser,
  ): Promise<void> {
    const ascp = await this.findOne(id);
    if (
      !peutModifier(ascp.statutValidation, new Set(utilisateur.permissionCodes))
    ) {
      const lang = I18nContext.current()?.lang;
      throw new ConflictException(
        this.i18n.t('ascp.ficheEnCoursDeValidation', { lang }),
      );
    }
  }

  /**
   * Change le statut fonctionnel avec date d'effet (§6.5). Le cycle de vie
   * ne prévoit pas de suppression physique — un ASCp inactif ou décédé reste
   * consultable dans l'historique.
   */
  /**
   * Changement de statut fonctionnel (§9 champ 58). Sur une fiche validée, le
   * régime de l'attribut décide : cette route ne doit pas être une porte
   * dérobée pour contourner le workflow qui s'applique au même champ via
   * PATCH /ascp/:id — c'est le paramétrage de gouvernance qui tranche, une
   * fois pour les deux chemins.
   */
  async changerStatut(
    id: string,
    statut: StatutASC,
    dateEffet: string,
    utilisateurId: string,
  ): Promise<Ascp | ReponseDemandeCreee> {
    const ascp = await this.findOne(id);

    if (ascp.valide) {
      const modeStatut = await this.parametres.modeDe(
        EntiteCible.ASCP,
        'statutFonctionnel',
      );
      if (modeStatut !== ModeGouvernance.DIRECT) {
        return this.soumettreDemandes(
          ascp,
          { statutFonctionnel: statut, dateEffetStatut: dateEffet },
          utilisateurId,
        );
      }
    }

    ascp.statutFonctionnel = statut;
    ascp.dateEffetStatut = dateEffet;
    return executerAvecAction(TypeActionAudit.CHANGEMENT_STATUT, () =>
      this.repo.save(ascp),
    );
  }

  /**
   * Requête SQL brute, restreinte au périmètre. Une CTE nommée comme la table
   * la masque pour tout le reste de la requête : les indicateurs existants
   * n'ont pas à être réécrits un par un (et aucun ne peut oublier le filtre).
   */
  private async lignes<T>(sql: string, perimetre: PerimetreGeo): Promise<T[]> {
    if (perimetre === null) return this.repo.query<T[]>(sql);
    if (perimetre.length === 0) {
      return this.repo.query<T[]>(
        `WITH ascp AS (SELECT * FROM ascp WHERE false) ${sql}`,
      );
    }
    const parametres: string[] = [];
    const colonne = (chemin: string): string => {
      const nom =
        this.repo.metadata.findColumnWithPropertyPath(chemin)?.databaseName;
      if (!nom) throw new Error(`Colonne inconnue : ${chemin}`);
      return `"${nom}"`;
    };
    const condition = conditionPerimetre(
      perimetre,
      {
        quartier: colonne('adresse.quartierId'),
        niveau: (nv) => colonne(COLONNES_GEO[nv].replace(/^a\./, '')),
      },
      (valeur) => {
        parametres.push(valeur);
        return `$${parametres.length}`;
      },
    );
    return this.repo.query<T[]>(
      `WITH ascp AS (SELECT * FROM ascp WHERE ${condition}) ${sql}`,
      parametres,
    );
  }

  private statsPubliquesEnCache: {
    valeur: { agents: number; regions: number };
    expireLe: number;
  } | null = null;

  /**
   * Compteurs publics (page de connexion). Mêmes exclusions que la liste — une
   * fiche absorbée par une fusion n'est pas comptée — et un cache d'une minute :
   * l'endpoint est ouvert, il ne doit pas devenir un moyen de solliciter la base.
   */
  async statsPubliques(): Promise<{ agents: number; regions: number }> {
    const maintenant = Date.now();
    if (
      this.statsPubliquesEnCache &&
      this.statsPubliquesEnCache.expireLe > maintenant
    ) {
      return this.statsPubliquesEnCache.valeur;
    }
    const [ligne] = await this.repo.query<
      { agents: number; regions: number }[]
    >(
      `SELECT COUNT(*)::int AS agents,
              COUNT(DISTINCT adresse_region)::int AS regions
       FROM ascp
       WHERE "fusionneVersId" IS NULL`,
    );
    const valeur = { agents: ligne?.agents ?? 0, regions: ligne?.regions ?? 0 };
    this.statsPubliquesEnCache = { valeur, expireLe: maintenant + 60_000 };
    return valeur;
  }

  /**
   * Indicateurs du tableau de bord. Mêmes exclusions que la liste : une fiche
   * absorbée ne doit pas gonfler les effectifs, sinon le dédoublonnage n'aurait
   * aucun effet visible.
   */
  async stats(utilisateur?: AuthenticatedUser) {
    const perimetre = await this.perimetres.de(utilisateur);
    // Le tableau de bord est le premier écran de chacun : une minute de cache, partagée par périmètre, évite de
    // recalculer les mêmes agrégats pour chaque utilisateur qui l'ouvre (engagement de 2 s sur 500 utilisateurs).
    return this.cacheStats.obtenir(JSON.stringify(perimetre), () =>
      this.calculerStats(perimetre),
    );
  }

  private readonly cacheStats = new CacheCourt<
    Awaited<ReturnType<AscpService['calculerStats']>>
  >(60_000);

  async calculerStats(perimetre: PerimetreGeo) {
    const [
      [totaux],
      parRegion,
      parDepartement,
      parTrancheAgeBrut,
      evolutionMensuelle,
      parCategorie,
      parNiveauScolaire,
      [contrats],
    ] = await Promise.all([
      this.lignes<TotauxStats>(
        `
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE a."statutFonctionnel" = 'ACTIF')::int AS actifs,
          COUNT(*) FILTER (WHERE a."statutFonctionnel" = 'INACTIF')::int AS inactifs,
          COUNT(*) FILTER (WHERE a."statutFonctionnel" = 'DECEDE')::int AS decedes,
          COUNT(*) FILTER (WHERE a.valide)::int AS valides,
          COUNT(*) FILTER (WHERE a."statutValidation" = 'SOUMISE')::int AS "enAttenteDistrict",
          COUNT(*) FILTER (WHERE a."statutValidation" = 'ENREGISTREE')::int AS "enAttenteRegion",
          COUNT(*) FILTER (WHERE a."statutValidation" = 'CONFIRMEE')::int AS "enAttenteDosts",
          COUNT(*) FILTER (WHERE a."statutValidation" = 'A_CORRIGER')::int AS "aCorriger",
          COUNT(*) FILTER (
            WHERE a."statutValidation" IN ('SOUMISE','ENREGISTREE','CONFIRMEE')
              AND COALESCE(a."statutDepuis", a."updatedAt") < '${dateLimiteTraitement().toISOString()}'::timestamp
          )::int AS "enRetard",
          COUNT(*) FILTER (WHERE a."createdAt" >= date_trunc('month', now()))::int AS "nouveauxMois",
          COUNT(*) FILTER (
            WHERE a."createdAt" >= date_trunc('month', now()) - interval '1 month'
              AND a."createdAt" < date_trunc('month', now())
          )::int AS "nouveauxMoisPrecedent",
          COUNT(*) FILTER (WHERE a.sexe = 'FEMININ')::int AS femmes,
          COUNT(*) FILTER (WHERE a.sexe = 'MASCULIN')::int AS hommes,
          COUNT(*) FILTER (WHERE a."besoinRenforcement" = true)::int AS "besoinRenforcement",
          ROUND(AVG(DATE_PART('year', AGE(a."dateNaissance")))::numeric, 1) AS "ageMoyen"
        FROM ascp a
        WHERE a."fusionneVersId" IS NULL`,
        perimetre,
      ),
      this.lignes<PointRegion>(
        `
        SELECT a.adresse_region AS region, COUNT(*)::int AS count
        FROM ascp a
        WHERE a.adresse_region IS NOT NULL AND a."fusionneVersId" IS NULL
        GROUP BY a.adresse_region
        ORDER BY count DESC, region`,
        perimetre,
      ),
      this.lignes<PointDepartement>(
        `
        SELECT a.adresse_departement AS departement, a.adresse_region AS region, COUNT(*)::int AS count
        FROM ascp a
        WHERE a.adresse_departement IS NOT NULL AND a."fusionneVersId" IS NULL
        GROUP BY a.adresse_departement, a.adresse_region
        ORDER BY count DESC, departement
        LIMIT 10`,
        perimetre,
      ),
      // Tranches alignées sur TRANCHES_AGE du frontend (clic sur une barre ->
      // liste filtrée par ageMin/ageMax).
      this.lignes<PointTrancheAge>(
        `
        SELECT tranche,
          COUNT(*) FILTER (WHERE sexe = 'MASCULIN')::int AS masculin,
          COUNT(*) FILTER (WHERE sexe = 'FEMININ')::int AS feminin,
          COUNT(*)::int AS total
        FROM (
          SELECT sexe,
            CASE
              WHEN "dateNaissance" IS NULL THEN 'inconnu'
              WHEN DATE_PART('year', AGE("dateNaissance")) < 25 THEN 'moins25'
              WHEN DATE_PART('year', AGE("dateNaissance")) < 35 THEN '25-34'
              WHEN DATE_PART('year', AGE("dateNaissance")) < 45 THEN '35-44'
              WHEN DATE_PART('year', AGE("dateNaissance")) < 55 THEN '45-54'
              ELSE '55plus'
            END AS tranche
          FROM ascp
          WHERE "fusionneVersId" IS NULL
        ) t
        GROUP BY tranche`,
        perimetre,
      ),
      // 12 derniers mois, mois vides compris (generate_series + LEFT JOIN).
      this.lignes<PointMois>(
        `
        SELECT to_char(m.mois, 'YYYY-MM') AS mois, COUNT(a.id)::int AS count
        FROM generate_series(
          date_trunc('month', now()) - interval '11 months',
          date_trunc('month', now()),
          interval '1 month'
        ) AS m(mois)
        LEFT JOIN ascp a
          ON a."fusionneVersId" IS NULL
         AND a."createdAt" >= m.mois
         AND a."createdAt" < m.mois + interval '1 month'
        GROUP BY m.mois
        ORDER BY m.mois`,
        perimetre,
      ),
      this.lignes<PointCategorie>(
        `
        SELECT c.type AS categorie, COUNT(DISTINCT c."ascpId")::int AS count
        FROM ascp_categories c
        JOIN ascp a ON a.id = c."ascpId" AND a."fusionneVersId" IS NULL
        GROUP BY c.type
        ORDER BY count DESC`,
        perimetre,
      ),
      this.lignes<PointNiveau>(
        `
        SELECT a.bgpro_niveau_scolaire AS niveau, COUNT(*)::int AS count
        FROM ascp a
        WHERE a.bgpro_niveau_scolaire IS NOT NULL AND a."fusionneVersId" IS NULL
        GROUP BY a.bgpro_niveau_scolaire
        ORDER BY a.bgpro_niveau_scolaire`,
        perimetre,
      ),
      this.lignes<TotalContrats>(
        `
        SELECT COUNT(DISTINCT ct."ascpId")::int AS contractualises
        FROM ascp_contrats ct
        JOIN ascp a ON a.id = ct."ascpId" AND a."fusionneVersId" IS NULL
        WHERE ct.contractualise = true`,
        perimetre,
      ),
    ]);

    const ORDRE_TRANCHES = [
      'moins25',
      '25-34',
      '35-44',
      '45-54',
      '55plus',
      'inconnu',
    ];
    const parTrancheAge = ORDRE_TRANCHES.map((tranche) => {
      const ligne = parTrancheAgeBrut.find((l) => l.tranche === tranche);
      return {
        tranche,
        masculin: ligne?.masculin ?? 0,
        feminin: ligne?.feminin ?? 0,
        total: ligne?.total ?? 0,
      };
    });

    return {
      ...totaux,
      ageMoyen: totaux.ageMoyen == null ? null : Number(totaux.ageMoyen),
      brouillons: totaux.total - totaux.valides,
      contractualises: contrats?.contractualises ?? 0,
      parRegion,
      parDepartement,
      parTrancheAge,
      evolutionMensuelle,
      parCategorie,
      parNiveauScolaire,
    };
  }

  // ---------------------------------------------------------------------
  // Helpers partagés création / mise à jour
  // ---------------------------------------------------------------------

  /**
   * Retire du DTO ce qui n'est pas une colonne scalaire de `Ascp` : les
   * collections liées, les clés de pilotage du workflow, et les sous-champs
   * {lat,lng} des colonnes `geometry` (PostGIS) que TypeORM ne sait pas
   * écrire depuis un save() — voir ecrireGeometries().
   */
  private champsScalairesSansGeometrie(
    dto: CreateAscpDto | UpdateAscpDto,
  ): Partial<Ascp> {
    const champs: Record<string, unknown> = { ...dto };
    for (const cle of [...CLES_COLLECTIONS, ...CLES_WORKFLOW]) {
      delete champs[cle];
    }

    if (champs.adresse) {
      const adresse = { ...(champs.adresse as Record<string, unknown>) };
      delete adresse.geolocalisationDomicile;
      champs.adresse = adresse;
    }
    if (champs.backgroundProfessionnel) {
      const bgPro = {
        ...(champs.backgroundProfessionnel as Record<string, unknown>),
      };
      delete bgPro.geolocalisationTravail;
      champs.backgroundProfessionnel = bgPro;
    }

    return champs;
  }

  private extraireGeometries(
    dto: CreateAscpDto | UpdateAscpDto,
  ): { colonne: string; point: PointDto }[] {
    const points: { colonne: string; point: PointDto }[] = [];
    if (dto.adresse?.geolocalisationDomicile) {
      points.push({
        colonne: 'adresse_geolocalisation',
        point: dto.adresse.geolocalisationDomicile,
      });
    }
    if (dto.backgroundProfessionnel?.geolocalisationTravail) {
      points.push({
        colonne: 'bgpro_geolocalisation_travail',
        point: dto.backgroundProfessionnel.geolocalisationTravail,
      });
    }
    return points;
  }

  /**
   * Colonnes géométriques (PostGIS) : TypeORM ne convertit pas un objet
   * {lat,lng} en `geometry` — écriture en SQL brut paramétré, plutôt qu'un
   * ValueTransformer non testé sous charge concurrente (voir
   * docs/analyse-technique-modele-domaine-ASCp.md §5). Factorisé pour la
   * création *et* la mise à jour : l'update() précédent laissait l'objet
   * {lat,lng} arriver jusqu'au save(), ce qui corrompait la colonne.
   */
  private async ecrireGeometries(
    manager: EntityManager,
    ascpId: string,
    points: { colonne: string; point: PointDto }[],
  ): Promise<void> {
    for (const { colonne, point } of points) {
      await manager.query(
        `UPDATE ascp SET "${colonne}" = ST_SetSRID(ST_MakePoint($1,$2),4326) WHERE id = $3`,
        [point.lng, point.lat, ascpId],
      );
    }
  }

  /**
   * Écrit les collections liées de l'agrégat. `remplacer` vide la collection
   * concernée avant réécriture (mise à jour) ; à la création il n'y a rien à
   * vider. Voir le contrat documenté sur update().
   */
  private async ecrireCollections(
    manager: EntityManager,
    ascpId: string,
    dto: CreateAscpDto | UpdateAscpDto,
    remplacer: boolean,
  ): Promise<void> {
    if (dto.categories !== undefined) {
      if (remplacer) await this.viderCollection(manager, CategorieAscp, ascpId);
      if (dto.categories.length) {
        await manager.save(
          dto.categories.map((c) =>
            manager.create(CategorieAscp, { ...c, ascpId }),
          ),
        );
      }
    }

    if (dto.parcoursFormation !== undefined) {
      if (remplacer) {
        // Les validations sont supprimées explicitement (et non laissées au
        // ON DELETE CASCADE) pour qu'elles apparaissent dans l'historique.
        const parcoursExistant = await manager.findOne(ParcoursFormation, {
          where: { ascpId },
          relations: ['validations'],
        });
        if (parcoursExistant) {
          if (parcoursExistant.validations?.length) {
            await manager.remove(parcoursExistant.validations);
          }
          await manager.remove(parcoursExistant);
        }
      }
      const { validations, ...parcoursFields } = dto.parcoursFormation;
      const parcours = manager.create(ParcoursFormation, {
        ...parcoursFields,
        ascpId,
      });
      await manager.save(parcours);
      if (validations?.length) {
        await this.verifierExistence(
          manager,
          ModuleFormation,
          validations.map((v) => v.moduleFormationId),
          'Module de formation',
        );
        await manager.save(
          validations.map((v) =>
            manager.create(ValidationModule, {
              ...v,
              parcoursFormationId: parcours.id,
            }),
          ),
        );
      }
    }

    if (dto.activites !== undefined) {
      if (remplacer) await this.viderCollection(manager, Activite, ascpId);
      if (dto.activites.length) {
        await manager.save(
          dto.activites.map((a) => manager.create(Activite, { ...a, ascpId })),
        );
      }
    }

    // Supervision et Contrat sont des historiques, pas des collections
    // remplaçables : le §9 champ 60 (date de dernière supervision) et le §10
    // (« affecter un ASC… avec historique ») supposent que les lignes
    // antérieures subsistent. Le formulaire n'expose que la plus récente ;
    // en modification, on met donc à jour cette ligne-là au lieu de vider la
    // table, sans quoi chaque enregistrement réduirait l'historique à une
    // seule ligne.
    if (dto.supervision !== undefined) {
      const recente = remplacer
        ? await manager.findOne(Supervision, {
            where: { ascpId },
            order: { dateDerniereSupervision: 'DESC' },
          })
        : null;
      if (recente) {
        Object.assign(recente, dto.supervision);
        await manager.save(recente);
      } else {
        await manager.save(
          manager.create(Supervision, { ...dto.supervision, ascpId }),
        );
      }
    }

    if (dto.contrat !== undefined) {
      const { montantMensuel, ...contratFields } = dto.contrat;
      const valeurs = {
        ...contratFields,
        // Colonne `decimal` — TypeORM/pg attend une chaîne, pas le number du DTO.
        montantMensuel:
          montantMensuel != null ? String(montantMensuel) : undefined,
      };
      const contratRecent = remplacer
        ? await manager.findOne(Contrat, {
            where: { ascpId },
            order: { debutPriseEnCharge: 'DESC' },
          })
        : null;
      if (contratRecent) {
        Object.assign(contratRecent, valeurs);
        await manager.save(contratRecent);
      } else {
        await manager.save(manager.create(Contrat, { ...valeurs, ascpId }));
      }
    }

    if (dto.difficultes !== undefined) {
      if (remplacer)
        await this.viderCollection(manager, DifficulteRencontree, ascpId);
      if (dto.difficultes.length) {
        await manager.save(
          dto.difficultes.map((d) =>
            manager.create(DifficulteRencontree, { ...d, ascpId }),
          ),
        );
      }
    }

    // §9 champs 48-49 — dotations en équipements et intrants/médicaments
    if (dto.dotations !== undefined) {
      if (remplacer)
        await this.viderCollection(manager, DotationRessource, ascpId);
      if (dto.dotations.length) {
        await this.verifierExistence(
          manager,
          Ressource,
          dto.dotations.map((d) => d.ressourceId),
          'Ressource',
        );
        await manager.save(
          dto.dotations.map((d) =>
            manager.create(DotationRessource, { ...d, ascpId }),
          ),
        );
      }
    }

    // §9 champ 57 — modules souhaités en renforcement de capacités
    if (dto.besoinsRenforcementModuleIds !== undefined) {
      if (remplacer)
        await this.viderCollection(manager, BesoinRenforcement, ascpId);
      const moduleIds = [...new Set(dto.besoinsRenforcementModuleIds)];
      if (moduleIds.length) {
        await this.verifierExistence(
          manager,
          ModuleFormation,
          moduleIds,
          'Module de formation',
        );
        await manager.save(
          moduleIds.map((moduleFormationId) =>
            manager.create(BesoinRenforcement, { moduleFormationId, ascpId }),
          ),
        );
      }
    }

    // §9 champ 34 — zone d'intervention. On se contente de référencer des
    // localités existantes : la gestion du référentiel géographique (CRUD
    // Localite) relève de S11 et n'est pas du ressort de ce service.
    if (dto.zonesInterventionLocaliteIds !== undefined) {
      if (remplacer)
        await this.viderCollection(manager, ZoneIntervention, ascpId);
      const localiteIds = [...new Set(dto.zonesInterventionLocaliteIds)];
      if (localiteIds.length) {
        await this.verifierExistence(
          manager,
          Localite,
          localiteIds,
          'Localité',
        );
        const dateDebut = new Date().toISOString().slice(0, 10);
        await manager.save(
          localiteIds.map((localiteId) =>
            manager.create(ZoneIntervention, { localiteId, ascpId, dateDebut }),
          ),
        );
      }
    }
  }

  /**
   * Supprime les lignes d'une collection en les chargeant d'abord : un
   * `manager.delete()` en masse ne déclenche aucun événement TypeORM et
   * échapperait donc au journal d'audit (§10 : historique complet).
   */
  private async viderCollection<T extends { ascpId: string }>(
    manager: EntityManager,
    cible: new () => T,
    ascpId: string,
  ): Promise<void> {
    const existantes = await manager.find(cible, {
      where: { ascpId } as FindOptionsWhere<T>,
    });
    if (existantes.length) await manager.remove(existantes);
  }

  /** 400 explicite plutôt qu'une violation de clé étrangère en 500. */
  private async verifierExistence<T extends { id: string }>(
    manager: EntityManager,
    cible: new () => T,
    ids: string[],
    libelle: string,
  ): Promise<void> {
    const lang = I18nContext.current()?.lang;
    const uniques = [...new Set(ids)];
    if (!uniques.length) return;
    const trouves = await manager.find(cible, {
      where: { id: In(uniques) } as FindOptionsWhere<T>,
    });
    const connus = new Set(trouves.map((t) => t.id));
    const manquants = uniques.filter((id) => !connus.has(id));
    if (manquants.length) {
      throw new BadRequestException(
        this.i18n.t('ascp.referenceInconnue', {
          lang,
          args: { libelle, manquants: manquants.join(', ') },
        }),
      );
    }
  }
}
