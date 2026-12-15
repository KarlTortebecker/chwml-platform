import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, QueryFailedError, Repository } from 'typeorm';
import {
  executerAvecAction,
  executerAvecUtilisateur,
} from '../../audit/audit-context';
import { PERMISSIONS } from '../../acces/constants/permissions.constants';
import { TypeActionAudit } from '../entities/ascp-audit-log.entity';
import type { AuthenticatedUser } from '../../acces/types/authenticated-user.type';
import {
  Localite,
  TypeLocalite,
} from '../../geographie/entities/localite.entity';
import { Ascp, StatutValidation } from '../entities/ascp.entity';
import {
  ImportAscp,
  LigneRapport,
  ModeImport,
  ResultatLigne,
  StatutImport,
} from '../entities/import-ascp.entity';
import { AscpService } from '../ascp.service';
import { PerimetreService } from '../perimetre.service';
import type { CreateAscpDto } from '../dto/create-ascp.dto';
import { ModuleFormation } from '../../referentiels/entities/module-formation.entity';
import { Ressource } from '../../referentiels/entities/ressource.entity';
import { LigneAnalysee, cleIdentite } from './import-ascp.format';
import { modificationsPour } from './import-ascp.diff';
import { IndexGeo } from './import-ascp.geo';
import { BOM, FichierIllisible, analyserFichier } from './import-ascp.lecture';
import { CatalogueSections, sectionsPourDto } from './import-ascp.catalogue';

/** Au-delà, le rapport ne détaille plus les lignes (les compteurs restent exacts). */
const RAPPORT_MAX = 20_000;
/** Fréquence d'enregistrement de l'avancement, en lignes. */
const PAS_PROGRESSION = 100;
const LOT_REQUETE = 1000;

const STATUTS_EN_EXAMEN = new Set<StatutValidation>([
  StatutValidation.SOUMISE,
  StatutValidation.ENREGISTREE,
  StatutValidation.CONFIRMEE,
]);

interface Existants {
  parReference: Map<string, Ascp>;
  parCode: Map<string, Ascp>;
  parCni: Map<string, Ascp>;
  /** Secours : nom, prénom et date de naissance (voir `cleIdentite`). */
  parIdentite: Map<string, Ascp[]>;
}

interface OptionsImport {
  mode: ModeImport;
  simulation: boolean;
  valider: boolean;
}

/**
 * Import en masse des agents (cahier des charges §6.6 et §10).
 *
 * Principes :
 *  - **rejouable** : une ligne retrouve sa fiche par sa référence (matricule du
 *    fichier source), à défaut par son identifiant national, à défaut par sa
 *    CNI. La DOSTS fournira d'abord un fichier test puis la version finale :
 *    la seconde mise à jour la première au lieu de la doubler ;
 *  - **sans contournement** : chaque fiche passe par `AscpService.create` ou
 *    `update`, donc par l'identifiant unique, le contrôle de CNI, le journal
 *    d'audit et le périmètre — aucune écriture directe en base ;
 *  - **dans la chaîne de validation** : une fiche importée est un brouillon ; il
 *    n'y a pas de raccourci vers « validée » ;
 *  - **prudent avec l'existant** : une fiche validée, fusionnée ou en cours
 *    d'examen n'est jamais modifiée par un import (elle est signalée).
 */
@Injectable()
export class ImportAscpService implements OnModuleInit {
  private readonly logger = new Logger(ImportAscpService.name);
  private enCours = false;

  constructor(
    @InjectRepository(ImportAscp)
    private readonly lots: Repository<ImportAscp>,
    @InjectRepository(Ascp)
    private readonly ascps: Repository<Ascp>,
    @InjectRepository(Localite)
    private readonly localites: Repository<Localite>,
    @InjectRepository(ModuleFormation)
    private readonly modules: Repository<ModuleFormation>,
    @InjectRepository(Ressource)
    private readonly ressources: Repository<Ressource>,
    private readonly ascpService: AscpService,
    private readonly perimetres: PerimetreService,
  ) {}

  /** Un lot « en cours » au démarrage est un lot que le redémarrage a interrompu. */
  async onModuleInit(): Promise<void> {
    await this.lots.update(
      { statut: StatutImport.EN_COURS },
      {
        statut: StatutImport.ECHEC,
        erreur: 'Interrompu par un redémarrage du serveur : relancer l’import.',
        termineLe: new Date(),
      },
    );
  }

  async lancer(
    fichier: { buffer: Buffer; originalname: string },
    options: OptionsImport,
    utilisateur: AuthenticatedUser,
  ): Promise<ImportAscp> {
    if (
      options.valider &&
      !utilisateur.permissionCodes.includes(PERMISSIONS.ASCP_VALIDATE)
    )
      throw new ForbiddenException(
        'Marquer les fiches comme validées exige le droit de validation finale.',
      );
    if (this.enCours)
      throw new ConflictException(
        'Un import est déjà en cours : attendre sa fin avant d’en lancer un autre.',
      );
    let analyse;
    try {
      analyse = await analyserFichier(fichier.buffer, fichier.originalname);
    } catch (e) {
      if (e instanceof FichierIllisible)
        throw new BadRequestException(e.message);
      throw e;
    }

    const lot = await this.lots.save(
      this.lots.create({
        nomFichier: fichier.originalname.slice(0, 255),
        mode: options.mode,
        simulation: options.simulation,
        valider: options.valider,
        total: analyse.lignes.length,
        colonnesReconnues: analyse.colonnes.reconnues,
        colonnesIgnorees: analyse.colonnes.ignorees,
        creeParId: utilisateur.id,
      }),
    );

    this.enCours = true;
    void this.executer(lot.id, analyse.lignes, options, utilisateur)
      .catch(async (e: unknown) => {
        this.logger.error(`Import ${lot.id} en échec`, e);
        await this.lots.update(lot.id, {
          statut: StatutImport.ECHEC,
          erreur: e instanceof Error ? e.message : String(e),
          termineLe: new Date(),
        });
      })
      .finally(() => {
        this.enCours = false;
      });
    return lot;
  }

  async obtenir(id: string): Promise<ImportAscp> {
    const lot = await this.lots.findOne({ where: { id } });
    if (!lot) throw new NotFoundException('Import introuvable');
    return lot;
  }

  /** Derniers lots, sans le détail du rapport. */
  lister(limite = 20): Promise<ImportAscp[]> {
    return this.lots.find({
      order: { createdAt: 'DESC' },
      take: limite,
      select: {
        id: true,
        nomFichier: true,
        mode: true,
        simulation: true,
        valider: true,
        statut: true,
        total: true,
        traitees: true,
        creees: true,
        misesAJour: true,
        inchangees: true,
        ignorees: true,
        rejetees: true,
        avertissements: true,
        createdAt: true,
        termineLe: true,
      },
    });
  }

  // ---------------------------------------------------------------------
  // Traitement
  // ---------------------------------------------------------------------

  private async executer(
    lotId: string,
    lignes: LigneAnalysee[],
    options: OptionsImport,
    utilisateur: AuthenticatedUser,
  ): Promise<void> {
    const index = new IndexGeo(await this.noeuds());
    const catalogue = new CatalogueSections(
      await this.modules.find({ select: { id: true, libelle: true } }),
      await this.ressources.find({ select: { id: true, nom: true } }),
    );
    const perimetre = await this.perimetres.de(utilisateur);
    const existants = await this.chargerExistants(lignes);
    const referencesVues = new Map<string, number>();
    const cnisVues = new Map<string, number>();
    const identitesVues = new Map<string, number>();

    const c = {
      traitees: 0,
      creees: 0,
      misesAJour: 0,
      inchangees: 0,
      ignorees: 0,
      rejetees: 0,
      avertissements: 0,
    };
    const rapport: LigneRapport[] = [];
    let tronque = false;

    for (const ligne of lignes) {
      const { resultat, message, avertissements } = await this.traiterLigne(
        ligne,
        {
          index,
          catalogue,
          perimetre,
          existants,
          referencesVues,
          cnisVues,
          identitesVues,
        },
        options,
        utilisateur,
      );
      c.traitees++;
      if (resultat === ResultatLigne.CREE) c.creees++;
      else if (resultat === ResultatLigne.MIS_A_JOUR) c.misesAJour++;
      else if (resultat === ResultatLigne.INCHANGE) c.inchangees++;
      else if (resultat === ResultatLigne.IGNORE) c.ignorees++;
      else c.rejetees++;
      if (avertissements) c.avertissements++;

      if (message) {
        if (rapport.length < RAPPORT_MAX)
          rapport.push({ ligne: ligne.numero, resultat, message });
        else tronque = true;
      }
      if (c.traitees % PAS_PROGRESSION === 0) await this.lots.update(lotId, c);
    }

    await this.lots.update(lotId, {
      ...c,
      rapport,
      rapportTronque: tronque,
      statut: StatutImport.TERMINE,
      termineLe: new Date(),
    });
  }

  private async traiterLigne(
    ligne: LigneAnalysee,
    ctx: {
      index: IndexGeo;
      catalogue: CatalogueSections;
      perimetre: Awaited<ReturnType<PerimetreService['de']>>;
      existants: Existants;
      referencesVues: Map<string, number>;
      cnisVues: Map<string, number>;
      identitesVues: Map<string, number>;
    },
    options: OptionsImport,
    utilisateur: AuthenticatedUser,
  ): Promise<{
    resultat: ResultatLigne;
    message: string;
    avertissements: boolean;
  }> {
    const rejet = (message: string) => ({
      resultat: ResultatLigne.REJETE,
      message,
      avertissements: false,
    });
    const { fiche } = ligne;
    if (ligne.erreurs.length) return rejet(ligne.erreurs.join(' ; '));
    const avertissements = [...ligne.avertissements];

    // Doublons à l'intérieur du fichier : la seconde occurrence est refusée.
    const reference = fiche.referenceExterne;
    let cni = fiche.champs.numeroCNI as string | undefined;
    if (reference) {
      const vue = ctx.referencesVues.get(reference);
      if (vue)
        return rejet(`Référence « ${reference} » déjà utilisée ligne ${vue}`);
      ctx.referencesVues.set(reference, ligne.numero);
    }
    if (cni) {
      const vue = ctx.cnisVues.get(cni);
      if (vue) {
        // Une référence identifie déjà la ligne : la CNI répétée (erreur de saisie
        // ou doublon) n'est pas enregistrée, l'agent l'est, et le doublon signalé.
        if (!reference)
          return rejet(`CNI « ${cni} » déjà utilisée ligne ${vue}`);
        avertissements.push(
          `CNI « ${cni} » déjà portée ligne ${vue} : non enregistrée, doublon possible à examiner`,
        );
        delete fiche.champs.numeroCNI;
        cni = undefined;
      } else ctx.cnisVues.set(cni, ligne.numero);
    }

    let parIdentite = false;
    let existante: Ascp | null =
      (reference && ctx.existants.parReference.get(reference)) ||
      (fiche.codeAscp && ctx.existants.parCode.get(fiche.codeAscp)) ||
      (cni && ctx.existants.parCni.get(cni)) ||
      null;

    // Secours : nom, prénom et date de naissance. Un seul agent correspond → c'est lui ;
    // plusieurs → on ne devine pas, la ligne est rejetée.
    const identite = cleIdentite(
      fiche.champs.nomComplet,
      fiche.champs.prenom,
      fiche.champs.dateNaissance,
    );
    if (identite) {
      const vue = ctx.identitesVues.get(identite);
      if (vue)
        avertissements.push(
          `Mêmes nom, prénom et date de naissance que la ligne ${vue} : doublon probable`,
        );
      else ctx.identitesVues.set(identite, ligne.numero);
      if (!existante) {
        const trouvees = ctx.existants.parIdentite.get(identite) ?? [];
        if (trouvees.length > 1)
          return rejet(
            'Plusieurs agents portent ce nom, ce prénom et cette date de naissance : indiquer la référence ou la CNI',
          );
        if (trouvees.length === 1) {
          existante = trouvees[0];
          parIdentite = true;
          avertissements.push(
            `Agent retrouvé par son nom, son prénom et sa date de naissance (${existante.codeAscp})`,
          );
        }
      }
    }

    if (
      existante &&
      reference &&
      existante.referenceExterne &&
      existante.referenceExterne !== reference
    )
      return rejet(
        `La fiche retrouvée (${existante.codeAscp}) porte déjà une autre référence (« ${existante.referenceExterne} »)`,
      );
    if (existante && options.mode === ModeImport.CREATION)
      return rejet(`Cet agent existe déjà (${existante.codeAscp})`);
    if (!existante && options.mode === ModeImport.MISE_A_JOUR)
      return rejet('Agent introuvable : rien à mettre à jour');

    if (existante) {
      if (existante.valide)
        return this.ignore(
          'Fiche validée : toute modification passe par une demande de modification',
        );
      if (existante.fusionneVersId)
        return this.ignore('Fiche absorbée par une fusion de doublons');
      if (STATUTS_EN_EXAMEN.has(existante.statutValidation))
        return this.ignore(
          `Fiche en cours d’examen (${existante.statutValidation.toLowerCase()}) : non modifiée`,
        );
    }

    // Géographie : obligatoire pour créer ; pour mettre à jour, seulement si le fichier la fournit.
    const fournitGeo = Object.values(fiche.geo).some(Boolean);
    let adresse: Record<string, string> | undefined;
    if (!existante || fournitGeo) {
      const resolue = ctx.index.resoudre(fiche.geo);
      if (resolue.erreurs.length) return rejet(resolue.erreurs.join(' ; '));
      avertissements.push(...resolue.avertissements);
      adresse = resolue.adresse as Record<string, string>;
    }

    if (ctx.perimetre !== null) {
      const cibles = [adresse, existante?.adresse].filter(Boolean);
      for (const cible of cibles) {
        if (!(await this.perimetres.autorise(cible, ctx.perimetre)))
          return rejet('Hors de votre périmètre géographique');
      }
    }

    // Retrouvé par nom, prénom et date de naissance : ces trois champs sont la clé, on ne les réécrit pas
    // (sinon « ZOA » deviendrait « zoa » si le fichier change la casse).
    const champs = { ...fiche.champs };
    if (parIdentite) {
      delete champs.nomComplet;
      delete champs.prenom;
      delete champs.dateNaissance;
    }

    // Sections II à V : rapprochées du catalogue, résumées par une empreinte qui
    // dit si elles ont changé depuis le dernier import de cet agent.
    const sections = fiche.sections
      ? sectionsPourDto(fiche.sections, ctx.catalogue, avertissements)
      : null;
    const sectionsAEcrire =
      sections && sections.empreinte !== existante?.empreinteImport
        ? sections
        : null;

    let dto: Record<string, unknown> = { ...champs };
    if (adresse) dto.adresse = adresse;
    if (fiche.categories) dto.categories = fiche.categories;
    if (reference) dto.referenceExterne = reference;

    // Fiche existante : on n'écrit que ce qui change. Rien à écrire et rien à valider : « déjà conforme ».
    let modifiee = true;
    if (existante) {
      const diff = modificationsPour(
        existante,
        champs,
        adresse,
        fiche.categories,
        reference,
      );
      if (!diff && !sectionsAEcrire && !options.valider)
        return {
          resultat: ResultatLigne.INCHANGE,
          message: '',
          avertissements: false,
        };
      modifiee = diff !== null || sectionsAEcrire !== null;
      dto = { ...(diff?.champs ?? {}) };
      if (diff?.adresse) dto.adresse = diff.adresse;
      if (diff?.categories) dto.categories = diff.categories;
      if (diff?.referenceExterne) dto.referenceExterne = diff.referenceExterne;
    }
    if (sectionsAEcrire) {
      const { backgroundProfessionnel, ...collections } = sectionsAEcrire.dto;
      Object.assign(dto, collections);
      // Le parcours est un sous-objet de la fiche : il complète ce que la fiche porte déjà.
      if (backgroundProfessionnel)
        dto.backgroundProfessionnel = backgroundProfessionnel;
    }

    const resultat = existante ? ResultatLigne.MIS_A_JOUR : ResultatLigne.CREE;
    const message = avertissements.join(' ; ');

    if (!options.simulation) {
      try {
        await executerAvecUtilisateur(utilisateur.id, async () => {
          let id = existante?.id;
          if (!existante)
            id = (
              await this.ascpService.create(
                dto as unknown as CreateAscpDto,
                utilisateur.id,
                { sansChampsObligatoires: true },
              )
            ).id;
          else if (modifiee)
            await this.ascpService.update(existante.id, dto, utilisateur.id);
          if (sectionsAEcrire && id)
            await this.ascps.update(id, {
              empreinteImport: sectionsAEcrire.empreinte,
            });
          if (options.valider && id) await this.marquerValidee(id, utilisateur);
        });
      } catch (e) {
        return rejet(this.messageDErreur(e));
      }
    }
    return { resultat, message, avertissements: avertissements.length > 0 };
  }

  /**
   * Reprise validée par la DOSTS : la fiche passe directement à « validée ». C'est
   * l'unique exception à la règle « aucune étape sautée », réservée à qui détient
   * la validation finale et tracée au journal d'audit (action VALIDATION).
   */
  private marquerValidee(id: string, utilisateur: AuthenticatedUser) {
    return executerAvecAction(TypeActionAudit.VALIDATION, async () => {
      const fiche = await this.ascps.findOneByOrFail({ id });
      Object.assign(fiche, {
        statutValidation: StatutValidation.VALIDEE,
        valide: true,
        valideParId: utilisateur.id,
        motifRejet: null,
      });
      await this.ascps.save(fiche);
    });
  }

  private ignore(message: string) {
    return {
      resultat: ResultatLigne.IGNORE,
      message,
      avertissements: false,
    };
  }

  private messageDErreur(e: unknown): string {
    if (e instanceof HttpException) {
      const reponse = e.getResponse();
      if (typeof reponse === 'string') return reponse;
      const message = (reponse as { message?: string | string[] }).message;
      return Array.isArray(message)
        ? message.join(' ; ')
        : (message ?? e.message);
    }
    if (e instanceof QueryFailedError)
      return (e as QueryFailedError & { code?: string }).code === '23505'
        ? 'Conflit d’unicité (CNI ou référence déjà utilisée)'
        : 'Valeur refusée par la base de données';
    this.logger.error('Erreur inattendue pendant un import', e);
    return 'Erreur inattendue';
  }

  private noeuds() {
    return this.localites.find({
      where: {
        type: In([
          TypeLocalite.REGION,
          TypeLocalite.DEPARTEMENT,
          TypeLocalite.DISTRICT,
          TypeLocalite.ARRONDISSEMENT,
          TypeLocalite.COMMUNE,
          TypeLocalite.AIRE_DE_SANTE,
        ]),
      },
      select: {
        id: true,
        nom: true,
        type: true,
        parentId: true,
        commune: true,
      },
    });
  }

  /** Fiches déjà en base que le fichier désigne, par référence, code ou CNI. */
  private async chargerExistants(lignes: LigneAnalysee[]): Promise<Existants> {
    const references = new Set<string>();
    const codes = new Set<string>();
    const cnis = new Set<string>();
    for (const { fiche } of lignes) {
      if (fiche.referenceExterne) references.add(fiche.referenceExterne);
      if (fiche.codeAscp) codes.add(fiche.codeAscp);
      const cni = fiche.champs.numeroCNI as string | undefined;
      if (cni) cnis.add(cni);
    }
    const resultat: Existants = {
      parReference: new Map(),
      parCode: new Map(),
      parCni: new Map(),
      parIdentite: new Map(),
    };
    const par = async (
      valeurs: Set<string>,
      colonne: 'referenceExterne' | 'codeAscp' | 'numeroCNI',
      cible: Map<string, Ascp>,
    ) => {
      const liste = [...valeurs];
      for (let i = 0; i < liste.length; i += LOT_REQUETE) {
        const fiches = await this.ascps.find({
          where: { [colonne]: In(liste.slice(i, i + LOT_REQUETE)) },
          relations: { categories: true },
        });
        for (const f of fiches) {
          const v = f[colonne];
          if (v) cible.set(v, f);
        }
      }
    };
    await par(references, 'referenceExterne', resultat.parReference);
    await par(codes, 'codeAscp', resultat.parCode);
    await par(cnis, 'numeroCNI', resultat.parCni);

    // Secours : les agents nés aux mêmes dates que les lignes qu'aucune clé n'a retrouvées.
    const dates = new Set<string>();
    for (const { fiche } of lignes) {
      const cni = fiche.champs.numeroCNI as string | undefined;
      const retrouvee =
        (fiche.referenceExterne &&
          resultat.parReference.has(fiche.referenceExterne)) ||
        (fiche.codeAscp && resultat.parCode.has(fiche.codeAscp)) ||
        (cni && resultat.parCni.has(cni));
      const naissance = fiche.champs.dateNaissance;
      if (!retrouvee && typeof naissance === 'string') dates.add(naissance);
    }
    const liste = [...dates];
    for (let i = 0; i < liste.length; i += LOT_REQUETE) {
      const fiches = await this.ascps.find({
        where: { dateNaissance: In(liste.slice(i, i + LOT_REQUETE)) },
        relations: { categories: true },
      });
      for (const f of fiches) {
        const cle = cleIdentite(f.nomComplet, f.prenom, f.dateNaissance);
        if (!cle) continue;
        const deja = resultat.parIdentite.get(cle);
        if (deja) deja.push(f);
        else resultat.parIdentite.set(cle, [f]);
      }
    }

    // Empreinte des sections du dernier import (colonne masquée des lectures ordinaires).
    // Une même fiche retrouvée par deux clés donne deux objets : tous doivent recevoir l'empreinte, sinon les
    // sections sont réécrites à chaque rejeu et les corrections faites à l'écran écrasées.
    const chargees = [
      ...resultat.parReference.values(),
      ...resultat.parCode.values(),
      ...resultat.parCni.values(),
      ...[...resultat.parIdentite.values()].flat(),
    ];
    const ids = [...new Set(chargees.map((f) => f.id))];
    const empreintes = new Map<string, string | null>();
    for (let i = 0; i < ids.length; i += LOT_REQUETE) {
      const lignes = await this.ascps.find({
        where: { id: In(ids.slice(i, i + LOT_REQUETE)) },
        select: { id: true, empreinteImport: true },
      });
      for (const l of lignes) empreintes.set(l.id, l.empreinteImport);
    }
    for (const f of chargees) f.empreinteImport = empreintes.get(f.id) ?? null;
    return resultat;
  }

  /** Rapport au format CSV (point-virgule, UTF-8 avec BOM) : une ligne par anomalie. */
  rapportCsv(lot: ImportAscp): string {
    const echapper = (v: string | number) =>
      `"${String(v).replace(/"/g, '""')}"`;
    const lignes = lot.rapport.map(
      (l) => `${l.ligne};${l.resultat};${echapper(l.message)}`,
    );
    return `${BOM}ligne;resultat;message\r\n${lignes.join('\r\n')}\r\n`;
  }
}
