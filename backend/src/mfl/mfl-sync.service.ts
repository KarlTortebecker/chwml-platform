import { ConflictException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import type { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { Localite } from '../geographie/entities/localite.entity';
import {
  CategorieStructure,
  StructureSanitaire,
} from '../geographie/entities/structure-sanitaire.entity';
import {
  ModeSynchroMfl,
  StatutSynchroMfl,
  SynchroMfl,
} from './entities/synchro-mfl.entity';
import { MflClient } from './mfl.client';
import {
  extraireFosas,
  lireCoordonneesFhir,
  lireIdentifiantsAttributs,
  lireUnites,
} from './mfl.parser';
import {
  IndexReferentiel,
  RapprochementNiveau,
  rapprocherHierarchie,
} from './mfl.rapprochement';
import { FiltresExport, FosaMfl, MflError, NiveauMfl } from './mfl.types';

export interface OptionsSynchro {
  mode?: ModeSynchroMfl;
  /** Fait tout, rapport compris, puis annule : rien n'est écrit en base. */
  simuler?: boolean;
  /** Mode complet seulement : désactive les FOSA qui ont disparu de l'export. */
  desactiverAbsentes?: boolean;
  idRegion?: string;
  idDistrict?: string;
}

export interface RapportSynchroMfl {
  mode: ModeSynchroMfl;
  simulation: boolean;
  /** Mode demandé s'il a dû être remplacé (incrémental sans point de reprise). */
  modeDemande?: ModeSynchroMfl;
  filtres: FiltresExport;
  export: { unites: number; ignorees: number; fosas: number };
  fosas: {
    crees: number;
    misAJour: number;
    /** Pour chaque champ modifié, le nombre de FOSA concernées (explique les mises à jour). */
    champsModifies: Record<string, number>;
    inchangees: number;
    desactivees: number;
    reactivees: number;
    absentesDeLExport: number;
    desactiveesParAbsence: number;
  };
  rattachement: {
    aire: number;
    districtSeulement: number;
    aucun: number;
    conserve: number;
    /** FOSA nouvelle d'un export partiel, rattachée comme les FOSA déjà connues de la même aire MFL. */
    heritage: number;
    parRaison: Record<string, number>;
    exemples: { fosa: string; chaine: string; raison: string }[];
  };
  coordonnees: { appliquees: number; ecartees: number; sansValeur: number };
  hierarchie: Record<NiveauMfl, RapprochementNiveau> | null;
  avertissements: string[];
}

class AnnulationSimulation extends Error {}

const MARGE_REPRISE_MS = 10 * 60 * 1000;
const MAX_AVERTISSEMENTS = 100;
const MAX_EXEMPLES = 50;

/** JSON à clés triées : PostgreSQL range les clés d'un jsonb à sa façon, la comparaison doit l'ignorer. */
const empreinte = (valeur: unknown): string =>
  JSON.stringify(valeur ?? null, (_cle, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v as Record<string, unknown>).sort(([a], [b]) =>
            a.localeCompare(b),
          ),
        )
      : v,
  );

const AUJOURDHUI = (): string => new Date().toISOString().slice(0, 10);
const MINUSCULE = (v: string | null | undefined): string =>
  (v ?? '').trim().toLowerCase();

/**
 * Synchronisation des formations sanitaires depuis la MFL (S16).
 *
 * Ce qui s'écrit : les FOSA (création, mise à jour par identifiant MFL puis par code,
 * désactivation à la suspension, jamais de suppression : des agents y sont rattachés).
 * Ce qui ne s'écrit pas : la géographie. Notre référentiel (districts et aires du
 * shapefile de la DOSTS) porte les périmètres des rôles ; la hiérarchie de la MFL n'est
 * que comparée, niveau par niveau, dans le rapport.
 */
@Injectable()
export class MflSyncService {
  private readonly log = new Logger(MflSyncService.name);
  private enCours = false;

  constructor(
    private readonly client: MflClient,
    private readonly config: ConfigService,
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(SynchroMfl)
    private readonly historique: Repository<SynchroMfl>,
  ) {}

  /** Dernières exécutions, plus récentes d'abord. */
  async lister(limite = 20): Promise<SynchroMfl[]> {
    return this.historique.find({
      order: { debutLe: 'DESC' },
      take: Math.min(Math.max(limite, 1), 100),
    });
  }

  async derniereReussie(): Promise<SynchroMfl | null> {
    return this.historique.findOne({
      where: { statut: StatutSynchroMfl.REUSSIE },
      order: { debutLe: 'DESC' },
    });
  }

  async synchroniser(
    options: OptionsSynchro = {},
    declencheePar: string | null = null,
  ): Promise<SynchroMfl> {
    if (this.enCours) {
      throw new ConflictException('Une synchronisation MFL est déjà en cours.');
    }
    this.enCours = true;
    const debut = new Date();
    const simuler = options.simuler ?? false;

    // Mode : l'incrémental reprend après la dernière synchro réussie ; sans elle, on fait un export complet.
    const demande = options.mode ?? ModeSynchroMfl.INCREMENTAL;
    const precedente = await this.derniereReussie();
    const mode =
      demande === ModeSynchroMfl.INCREMENTAL && precedente
        ? ModeSynchroMfl.INCREMENTAL
        : ModeSynchroMfl.COMPLET;
    const depuis =
      mode === ModeSynchroMfl.INCREMENTAL && precedente
        ? new Date(precedente.debutLe.getTime() - MARGE_REPRISE_MS)
        : null;

    const trace = await this.historique.save(
      this.historique.create({
        mode,
        statut: StatutSynchroMfl.EN_COURS,
        depuis,
        debutLe: debut,
        declencheePar,
      }),
    );

    try {
      const rapport = await this.executer(options, mode, depuis, simuler);
      if (demande !== mode) rapport.modeDemande = demande;
      trace.statut = simuler
        ? StatutSynchroMfl.SIMULEE
        : StatutSynchroMfl.REUSSIE;
      trace.rapport = rapport as unknown as Record<string, unknown>;
    } catch (e) {
      trace.statut = StatutSynchroMfl.ECHEC;
      trace.erreur =
        e instanceof MflError
          ? `[${e.code}] ${e.message}`
          : `Erreur inattendue pendant la synchronisation : ${(e as Error).message}`;
      this.log.error(trace.erreur);
    } finally {
      this.enCours = false;
      trace.finLe = new Date();
    }
    return this.historique.save(trace);
  }

  // ---------------------------------------------------------------------------

  private async executer(
    options: OptionsSynchro,
    mode: ModeSynchroMfl,
    depuis: Date | null,
    simuler: boolean,
  ): Promise<RapportSynchroMfl> {
    const cfg = this.client.configuration();
    const filtres: FiltresExport = {
      idRegion: options.idRegion,
      idDistrict: options.idDistrict,
      statutValidation: cfg?.statutValidation || undefined,
      patchDate: depuis?.toISOString(),
    };
    const ids = lireIdentifiantsAttributs(
      this.config.get<string>('MFL_ATTRIBUTS_JSON'),
    );

    const payload = await this.client.exporterDhis(filtres);
    const { unites, ignorees } = lireUnites(payload);
    const { fosas, hierarchie, avertissements } = extraireFosas(unites, ids);

    // Coordonnées : absentes de l'export DHIS2, présentes dans l'export FHIR.
    let coordonnees = new Map<string, { lat: number; lng: number }>();
    let ecartees = 0;
    if (this.config.get<string>('MFL_COORDONNEES') !== 'false') {
      try {
        const bundle = await this.client.exporterFhir(filtres);
        ({ parCode: coordonnees, ecartees } = lireCoordonneesFhir(bundle));
      } catch (e) {
        avertissements.push(
          `Coordonnées non récupérées (export FHIR) : ${e instanceof MflError ? e.message : (e as Error).message}`,
        );
      }
    }

    const rapport: RapportSynchroMfl = {
      mode,
      simulation: simuler,
      filtres,
      export: { unites: unites.length, ignorees, fosas: fosas.length },
      fosas: {
        crees: 0,
        misAJour: 0,
        champsModifies: {},
        inchangees: 0,
        desactivees: 0,
        reactivees: 0,
        absentesDeLExport: 0,
        desactiveesParAbsence: 0,
      },
      rattachement: {
        aire: 0,
        districtSeulement: 0,
        aucun: 0,
        conserve: 0,
        heritage: 0,
        parRaison: {},
        exemples: [],
      },
      coordonnees: { appliquees: 0, ecartees, sansValeur: 0 },
      hierarchie: null,
      avertissements,
    };

    try {
      await this.dataSource.transaction(async (manager) => {
        await this.appliquer(
          manager,
          fosas,
          hierarchie,
          coordonnees,
          rapport,
          options,
          mode,
        );
        if (simuler) throw new AnnulationSimulation();
      });
    } catch (e) {
      if (!(e instanceof AnnulationSimulation)) throw e;
    }
    rapport.avertissements = rapport.avertissements.slice(
      0,
      MAX_AVERTISSEMENTS,
    );
    return rapport;
  }

  private async appliquer(
    manager: EntityManager,
    fosas: FosaMfl[],
    hierarchie: { niveau: NiveauMfl; nom: string }[],
    coordonnees: Map<string, { lat: number; lng: number }>,
    rapport: RapportSynchroMfl,
    options: OptionsSynchro,
    mode: ModeSynchroMfl,
  ): Promise<void> {
    const repo = manager.getRepository(StructureSanitaire);
    // `update` demande un type « partiel profond » que le jsonb ne satisfait pas : le contenu est maîtrisé ici.
    const maj = (id: string, valeurs: Partial<StructureSanitaire>) =>
      repo.update(id, valeurs as QueryDeepPartialEntity<StructureSanitaire>);
    const localites = await manager.find(Localite, {
      select: ['id', 'nom', 'type', 'parentId'],
    });
    const index = new IndexReferentiel(localites);
    if (hierarchie.length) {
      rapport.hierarchie = rapprocherHierarchie(hierarchie, index);
    }

    const existantes = await repo.find();
    const parMflId = new Map<string, StructureSanitaire>();
    const parCode = new Map<string, StructureSanitaire>();
    for (const s of existantes) {
      if (s.mflId) parMflId.set(s.mflId, s);
      if (s.codeMfl) parCode.set(MINUSCULE(s.codeMfl), s);
    }
    // Aire MFL (identifiant du parent) → localité de nos FOSA déjà rattachées : sert aux FOSA nouvelles
    // d'un export partiel, dont la chaîne hiérarchique n'est pas dans la réponse.
    const localiteParParent = new Map<string, string>();
    for (const s of existantes) {
      const parent = s.attributsMfl?.parentId;
      if (typeof parent === 'string' && s.localiteId) {
        localiteParParent.set(parent, s.localiteId);
      }
    }
    const dansExport = new Set<string>();
    const aujourdhui = AUJOURDHUI();
    const maintenant = new Date();
    const avertir = (m: string) => {
      if (rapport.avertissements.length < MAX_AVERTISSEMENTS * 2)
        rapport.avertissements.push(m);
    };

    for (const f of fosas) {
      dansExport.add(f.id);
      const trouvee =
        parMflId.get(f.id) ??
        (f.code ? parCode.get(MINUSCULE(f.code)) : undefined);

      // --- Rattachement géographique
      const rapproche = index.rapprocher(f.chaine, f.chaineComplete);
      let localiteId: string | null | undefined;
      if (rapproche.raison === 'chaine-incomplete' && trouvee) {
        // Export partiel : on ne sait pas où est la FOSA, on garde ce qu'on avait.
        localiteId = undefined;
        rapport.rattachement.conserve++;
      } else if (
        rapproche.raison === 'chaine-incomplete' &&
        f.parentId &&
        localiteParParent.has(f.parentId)
      ) {
        localiteId = localiteParParent.get(f.parentId);
        rapport.rattachement.heritage++;
      } else {
        localiteId = rapproche.localiteId;
        if (rapproche.niveau === 'AIRE_DE_SANTE') rapport.rattachement.aire++;
        else if (rapproche.niveau === 'DISTRICT')
          rapport.rattachement.districtSeulement++;
        else rapport.rattachement.aucun++;
        if (rapproche.raison) {
          const r = rapport.rattachement;
          r.parRaison[rapproche.raison] =
            (r.parRaison[rapproche.raison] ?? 0) + 1;
          if (r.exemples.length < MAX_EXEMPLES) {
            r.exemples.push({
              fosa: f.nom,
              chaine: [f.chaine.region, f.chaine.district, f.chaine.aire]
                .filter(Boolean)
                .join(' › '),
              raison: rapproche.raison,
            });
          }
        }
      }

      // --- Valeurs MFL → nos champs
      const statut = MINUSCULE(f.statut);
      const categorie = statut.startsWith('privee')
        ? CategorieStructure.PRIVEE
        : statut === 'publique' || statut === 'parapublique'
          ? CategorieStructure.PUBLIC
          : null;
      const suspendue =
        f.suspension !== null && MINUSCULE(f.suspension) !== 'active';
      const nonFonctionnelle = MINUSCULE(f.fonctionnelle) === 'non';
      const etat = suspendue
        ? 'SUSPENDUE'
        : nonFonctionnelle
          ? 'NON_FONCTIONNELLE'
          : 'ACTIVE';
      if (MINUSCULE(f.legalite) === 'illegale')
        avertir(
          `FOSA signalée illégale par la MFL : ${f.nom} (${f.code ?? f.id})`,
        );
      if (!f.code) avertir(`FOSA sans code dans l'export : ${f.nom} (${f.id})`);

      const attributs = {
        statut: f.statut,
        categorie: f.categorie,
        tutelle: f.tutelle,
        type: f.type,
        fonctionnelle: f.fonctionnelle,
        localisation: f.localisation,
        legalite: f.legalite,
        suspension: f.suspension,
        validation: f.validation,
        parentId: f.parentId,
        chaine:
          f.chaineComplete || !trouvee
            ? f.chaine
            : (trouvee.attributsMfl?.chaine ?? f.chaine),
      } as Record<string, unknown>;

      const voulu: Partial<StructureSanitaire> = {
        codeMfl: f.code ?? trouvee?.codeMfl ?? (null as unknown as string),
        mflId: f.id,
        mflGuid: f.guid,
        nom: f.nom,
        niveau: f.type ?? (null as unknown as string),
        categorie: categorie as CategorieStructure,
        statut: etat,
      };

      if (!trouvee) {
        const creee = repo.create({
          ...voulu,
          localiteId: localiteId ?? null,
          attributsMfl: attributs,
          derniereSynchroMfl: maintenant,
          validiteFin: suspendue ? aujourdhui : null,
        });
        const sauvee = await repo.save(creee);
        rapport.fosas.crees++;
        if (suspendue) rapport.fosas.desactivees++;
        await this.ecrireCoordonnees(
          manager,
          sauvee.id,
          f,
          coordonnees,
          rapport,
        );
        parMflId.set(f.id, sauvee);
        if (f.parentId && sauvee.localiteId)
          localiteParParent.set(f.parentId, sauvee.localiteId);
        if (f.code) parCode.set(MINUSCULE(f.code), sauvee);
        continue;
      }

      // --- Mise à jour : seulement ce qui change
      const modifs: Partial<StructureSanitaire> = {};
      for (const [k, v] of Object.entries(voulu) as [
        keyof StructureSanitaire,
        unknown,
      ][]) {
        if ((trouvee[k] ?? null) !== (v ?? null))
          (modifs as Record<string, unknown>)[k] = v;
      }
      if (
        localiteId !== undefined &&
        (trouvee.localiteId ?? null) !== localiteId
      ) {
        modifs.localiteId = localiteId;
      }
      const attributsActuels = empreinte(trouvee.attributsMfl);
      if (attributsActuels !== empreinte(attributs))
        modifs.attributsMfl = attributs;

      // Désactivation à la suspension ; réactivation seulement si c'est nous qui l'avions désactivée.
      const desactiveeParNous =
        trouvee.attributsMfl?.desactiveeParSynchro === true;
      if (suspendue && !trouvee.validiteFin) {
        modifs.validiteFin = aujourdhui;
        rapport.fosas.desactivees++;
        attributs.desactiveeParSynchro = true;
        modifs.attributsMfl = attributs;
      } else if (!suspendue && trouvee.validiteFin && desactiveeParNous) {
        modifs.validiteFin = null;
        rapport.fosas.reactivees++;
      } else if (desactiveeParNous) {
        attributs.desactiveeParSynchro = true;
        if (empreinte(trouvee.attributsMfl) !== empreinte(attributs))
          modifs.attributsMfl = attributs;
      }

      const coordonneesChangees = await this.ecrireCoordonnees(
        manager,
        trouvee.id,
        f,
        coordonnees,
        rapport,
      );
      if (Object.keys(modifs).length) {
        for (const champ of Object.keys(modifs)) {
          rapport.fosas.champsModifies[champ] =
            (rapport.fosas.champsModifies[champ] ?? 0) + 1;
        }
        await maj(trouvee.id, {
          ...modifs,
          derniereSynchroMfl: maintenant,
        });
        rapport.fosas.misAJour++;
      } else {
        // Seule la date de passage change : pas une mise à jour.
        await maj(trouvee.id, { derniereSynchroMfl: maintenant });
        if (coordonneesChangees) rapport.fosas.misAJour++;
        else rapport.fosas.inchangees++;
      }
    }

    // --- FOSA disparues de l'export : visibles seulement dans un export complet, sans filtre.
    if (
      mode === ModeSynchroMfl.COMPLET &&
      !options.idRegion &&
      !options.idDistrict
    ) {
      for (const s of existantes) {
        if (!s.mflId || dansExport.has(s.mflId)) continue;
        rapport.fosas.absentesDeLExport++;
        if (options.desactiverAbsentes && !s.validiteFin) {
          await maj(s.id, {
            validiteFin: aujourdhui,
            attributsMfl: {
              ...(s.attributsMfl ?? {}),
              desactiveeParSynchro: true,
            },
          });
          rapport.fosas.desactiveesParAbsence++;
        }
      }
      if (rapport.fosas.absentesDeLExport && !options.desactiverAbsentes) {
        avertir(
          `${rapport.fosas.absentesDeLExport} FOSA connues ne figurent plus dans l'export (non validées, supprimées ou filtrées côté MFL) : laissées actives. Relancer avec « désactiver les absentes » pour les fermer.`,
        );
      }
    }
  }

  /** Écrit les coordonnées FHIR valides ; renvoie `true` si le point a changé. */
  private async ecrireCoordonnees(
    manager: EntityManager,
    id: string,
    f: FosaMfl,
    coordonnees: Map<string, { lat: number; lng: number }>,
    rapport: RapportSynchroMfl,
  ): Promise<boolean> {
    const point = f.code ? coordonnees.get(f.code) : undefined;
    if (!point) {
      rapport.coordonnees.sansValeur++;
      return false;
    }
    // Un UPDATE ... RETURNING rend `[lignes, nombre]` avec le pilote PostgreSQL de TypeORM.
    const resultat = await manager.query<unknown>(
      `UPDATE structures_sanitaires
          SET geolocalisation = ST_SetSRID(ST_MakePoint($1, $2), 4326)
        WHERE id = $3
          AND (geolocalisation IS NULL
               OR NOT ST_DWithin(geolocalisation, ST_SetSRID(ST_MakePoint($1, $2), 4326), 0.00001))
        RETURNING id`,
      [point.lng, point.lat, id],
    );
    const lignes =
      Array.isArray(resultat) && Array.isArray(resultat[0])
        ? (resultat[0] as unknown[])
        : [];
    if (lignes.length) {
      rapport.coordonnees.appliquees++;
      return true;
    }
    return false;
  }
}
