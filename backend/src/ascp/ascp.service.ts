import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import {
  Repository,
  ILike,
  In,
  IsNull,
  Between,
  LessThanOrEqual,
  MoreThanOrEqual,
  DataSource,
  EntityManager,
  FindOptionsWhere,
  FindOptionsOrder,
} from 'typeorm';
import { I18nService, I18nContext } from 'nestjs-i18n';
import { Ascp, StatutASC } from './entities/ascp.entity';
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
const CLES_WORKFLOW = ['motif', 'dateValiditeTemporelle'] as const;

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
    private readonly demandesService: DemandesModificationService,
    private readonly parametres: GouvernanceParametresService,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly i18n: I18nService,
  ) {}

  // ---------------------------------------------------------------------
  // Création
  // ---------------------------------------------------------------------

  async create(dto: CreateAscpDto, creeParId: string): Promise<Ascp> {
    const lang = I18nContext.current()?.lang;
    if (dto.numeroCNI) {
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
    return `ASCP-${annee}-${nextval.padStart(6, '0')}`;
  }

  // ---------------------------------------------------------------------
  // Lecture
  // ---------------------------------------------------------------------

  async findAll(query: QueryAscpDto, utilisateur?: AuthenticatedUser) {
    const {
      search,
      structureRattachementActuelleId,
      statut,
      region,
      sexe,
      ageMin,
      ageMax,
      sortBy,
      sortOrder,
      page,
      limit,
    } = query;
    const where: any[] = [];

    // Une fiche absorbée par une fusion de doublons sort du registre courant :
    // elle reste consultable par son identifiant et dans l'audit, mais ne doit
    // plus apparaître dans les listes ni être comptée deux fois.
    const base: Record<string, any> = { fusionneVersId: IsNull() };
    if (structureRattachementActuelleId)
      base.structureRattachementActuelleId = structureRattachementActuelleId;
    if (statut) base.statutFonctionnel = statut;
    if (region) base.adresse = { region };
    if (sexe) base.sexe = sexe;

    // Âge -> plage de dates de naissance (un âge ne se filtre pas directement,
    // seule la date de naissance est stockée). ageMin=20 exclut les nés après
    // (aujourd'hui - 20 ans) ; ageMax=30 exclut les nés avant (aujourd'hui - 31 ans).
    if (ageMin != null || ageMax != null) {
      const aujourdhui = new Date();
      const dateMax =
        ageMin != null
          ? new Date(
              aujourdhui.getFullYear() - ageMin,
              aujourdhui.getMonth(),
              aujourdhui.getDate(),
            )
          : undefined;
      const dateMin =
        ageMax != null
          ? new Date(
              aujourdhui.getFullYear() - ageMax - 1,
              aujourdhui.getMonth(),
              aujourdhui.getDate() + 1,
            )
          : undefined;
      if (dateMin && dateMax) base.dateNaissance = Between(dateMin, dateMax);
      else if (dateMax) base.dateNaissance = LessThanOrEqual(dateMax);
      else if (dateMin) base.dateNaissance = MoreThanOrEqual(dateMin);
    }

    if (search) {
      where.push({ ...base, nomComplet: ILike(`%${search}%`) });
      where.push({ ...base, prenom: ILike(`%${search}%`) });
      where.push({ ...base, codeAscp: ILike(`%${search}%`) });
    } else {
      where.push(base);
    }

    // Liste blanche de colonnes triables : évite d'exposer un tri sur une
    // colonne arbitraire (injection de nom de colonne via FindOptionsOrder).
    const ordre: FindOptionsOrder<Ascp> =
      sortBy === 'region'
        ? { adresse: { region: sortOrder ?? 'ASC' } }
        : sortBy
          ? { [sortBy]: sortOrder ?? 'ASC' }
          : { createdAt: 'DESC' };

    const [data, total] = await this.repo.findAndCount({
      where,
      order: ordre,
      skip: ((page ?? 1) - 1) * (limit ?? 20),
      take: limit ?? 20,
    });

    const masquer = await this.doitMasquerChampsSensibles(utilisateur);

    return {
      data: data.map((a) => this.masquerEntite(a, masquer)),
      total,
      page: page ?? 1,
      limit: limit ?? 20,
      pages: Math.ceil(total / (limit ?? 20)),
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

  async findOneDetail(
    id: string,
    utilisateur?: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    const lang = I18nContext.current()?.lang;
    const ascp = await this.repo.findOne({
      where: { id },
      relations: ['structureRattachementActuelle'],
    });
    if (!ascp)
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
    await this.findOne(id);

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

    if (ascp.valide) {
      return this.soumettreDemandes(ascp, dto, utilisateurId);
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

      await manager.save(ascp);
      await this.ecrireCollections(manager, ascp.id, dto, true);
      await this.ecrireGeometries(manager, ascp.id, points);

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
  async valider(id: string, valideParId: string): Promise<Ascp> {
    const ascp = await this.findOne(id);
    ascp.valide = true;
    ascp.valideParId = valideParId;
    return executerAvecAction(TypeActionAudit.VALIDATION, () =>
      this.repo.save(ascp),
    );
  }

  async rejeter(id: string, valideParId: string): Promise<Ascp> {
    const ascp = await this.findOne(id);
    ascp.valide = false;
    ascp.valideParId = valideParId;
    return executerAvecAction(TypeActionAudit.REJET, () =>
      this.repo.save(ascp),
    );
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

  async stats() {
    // Mêmes exclusions que findAll : une fiche absorbée ne doit pas gonfler
    // les effectifs, sinon le dédoublonnage n'aurait aucun effet visible.
    const total = await this.repo.count({
      where: { fusionneVersId: IsNull() },
    });
    const actifs = await this.repo.count({
      where: { statutFonctionnel: StatutASC.ACTIF, fusionneVersId: IsNull() },
    });

    const parRegionRaw = await this.repo
      .createQueryBuilder('a')
      .select('a.adresse_region', 'region')
      .addSelect('COUNT(*)', 'count')
      .where('a.adresse_region IS NOT NULL')
      .andWhere('a."fusionneVersId" IS NULL')
      .groupBy('a.adresse_region')
      .orderBy('count', 'DESC')
      .getRawMany<{ region: string; count: string }>();

    return { total, actifs, inactifs: total - actifs, parRegion: parRegionRaw };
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
