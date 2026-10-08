import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, QueryFailedError, Repository } from 'typeorm';
import { executerAvecUtilisateur } from '../../audit/audit-context';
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
import type { UpdateAscpDto } from '../dto/update-ascp.dto';
import { LigneAnalysee } from './import-ascp.format';
import { modificationsPour } from './import-ascp.diff';
import { IndexGeo } from './import-ascp.geo';
import { BOM, FichierIllisible, analyserFichier } from './import-ascp.lecture';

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
    options: { mode: ModeImport; simulation: boolean },
    utilisateur: AuthenticatedUser,
  ): Promise<ImportAscp> {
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
    options: { mode: ModeImport; simulation: boolean },
    utilisateur: AuthenticatedUser,
  ): Promise<void> {
    const index = new IndexGeo(await this.noeuds());
    const perimetre = await this.perimetres.de(utilisateur);
    const existants = await this.chargerExistants(lignes);
    const referencesVues = new Map<string, number>();
    const cnisVues = new Map<string, number>();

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
        { index, perimetre, existants, referencesVues, cnisVues },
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
      perimetre: Awaited<ReturnType<PerimetreService['de']>>;
      existants: Existants;
      referencesVues: Map<string, number>;
      cnisVues: Map<string, number>;
    },
    options: { mode: ModeImport; simulation: boolean },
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

    // Doublons à l'intérieur du fichier : la seconde occurrence est refusée.
    const reference = fiche.referenceExterne;
    const cni = fiche.champs.numeroCNI as string | undefined;
    if (reference) {
      const vue = ctx.referencesVues.get(reference);
      if (vue)
        return rejet(`Référence « ${reference} » déjà utilisée ligne ${vue}`);
      ctx.referencesVues.set(reference, ligne.numero);
    }
    if (cni) {
      const vue = ctx.cnisVues.get(cni);
      if (vue) return rejet(`CNI « ${cni} » déjà utilisée ligne ${vue}`);
      ctx.cnisVues.set(cni, ligne.numero);
    }

    const existante =
      (reference && ctx.existants.parReference.get(reference)) ||
      (fiche.codeAscp && ctx.existants.parCode.get(fiche.codeAscp)) ||
      (cni && ctx.existants.parCni.get(cni)) ||
      null;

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
    const avertissements = [...ligne.avertissements];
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

    let dto: Record<string, unknown> = { ...fiche.champs };
    if (adresse) dto.adresse = adresse;
    if (fiche.categories) dto.categories = fiche.categories;
    if (reference) dto.referenceExterne = reference;

    // Fiche existante : on n'écrit que ce qui change, et rien si tout est déjà conforme.
    if (existante) {
      const diff = modificationsPour(
        existante,
        fiche.champs,
        adresse,
        fiche.categories,
        reference,
      );
      if (!diff)
        return {
          resultat: ResultatLigne.INCHANGE,
          message: '',
          avertissements: false,
        };
      dto = { ...diff.champs };
      if (diff.adresse) dto.adresse = diff.adresse;
      if (diff.categories) dto.categories = diff.categories;
      if (diff.referenceExterne) dto.referenceExterne = diff.referenceExterne;
    }

    const resultat = existante ? ResultatLigne.MIS_A_JOUR : ResultatLigne.CREE;
    const message = avertissements.join(' ; ');

    if (!options.simulation) {
      try {
        await executerAvecUtilisateur(utilisateur.id, () =>
          existante
            ? this.ascpService.update(
                existante.id,
                dto as unknown as UpdateAscpDto,
                utilisateur.id,
              )
            : this.ascpService.create(
                dto as unknown as CreateAscpDto,
                utilisateur.id,
              ),
        );
      } catch (e) {
        return rejet(this.messageDErreur(e));
      }
    }
    return { resultat, message, avertissements: avertissements.length > 0 };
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
          TypeLocalite.AIRE_DE_SANTE,
        ]),
      },
      select: { id: true, nom: true, type: true, parentId: true },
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
