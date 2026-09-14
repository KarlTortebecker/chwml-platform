import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import {
  DataSource,
  EntityManager,
  Repository,
  SelectQueryBuilder,
} from 'typeorm';
import { I18nService, I18nContext } from 'nestjs-i18n';
import { randomUUID } from 'crypto';
import { Localite, TypeLocalite } from './entities/localite.entity';
import { CreateLocaliteDto, PointGeoDto } from './dto/create-localite.dto';
import { UpdateLocaliteDto } from './dto/update-localite.dto';
import { QueryLocaliteDto } from './dto/query-localite.dto';
import { DesactiverLocaliteDto } from './dto/desactiver-localite.dto';
import {
  ModeImport,
  type RapportImport,
  type RejetImport,
} from './dto/import-localites.dto';
import {
  construireChemin,
  niveauDe,
  exigeUnParent,
  parentAcceptable,
  parentsAttendus,
} from './hierarchie';
import { lireCsv } from './csv.util';

const AUJOURDHUI = (): string => new Date().toISOString().slice(0, 10);

/** Colonnes attendues du CSV d'import (§10 « Importation »). */
const COLONNES_IMPORT = [
  'type',
  'nom',
  'codeSource',
  'parentCodeSource',
  'validiteDebut',
] as const;

@Injectable()
export class LocalitesService {
  constructor(
    @InjectRepository(Localite)
    private readonly repo: Repository<Localite>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly i18n: I18nService,
  ) {}

  // ── Lecture ───────────────────────────────────────────────────────────────

  /**
   * Une localité est « active » tant que `validiteFin` est nulle ou postérieure
   * à la date du jour : la hiérarchie est versionnée, on ne supprime pas.
   */
  private filtrerActives(qb: SelectQueryBuilder<Localite>, alias = 'l'): void {
    qb.andWhere(
      `(${alias}.validiteFin IS NULL OR ${alias}.validiteFin >= :aujourdhui)`,
      { aujourdhui: AUJOURDHUI() },
    );
  }

  async findAll(query: QueryLocaliteDto) {
    const { type, parentId, search, inclureInactives, page, limit } = query;
    const p = page ?? 1;
    const l = limit ?? 20;

    const qb = this.repo.createQueryBuilder('l');
    if (type) qb.andWhere('l.type = :type', { type });
    if (parentId) qb.andWhere('l.parentId = :parentId', { parentId });
    if (search) {
      qb.andWhere('(l.nom ILIKE :search OR l.codeSource ILIKE :search)', {
        search: `%${search}%`,
      });
    }
    if (!inclureInactives) this.filtrerActives(qb);

    const [data, total] = await qb
      .orderBy('l.type', 'ASC')
      .addOrderBy('l.nom', 'ASC')
      .skip((p - 1) * l)
      .take(l)
      .getManyAndCount();

    return { data, total, page: p, limit: l, pages: Math.ceil(total / l) };
  }

  async findOne(id: string): Promise<Localite> {
    const localite = await this.repo.findOne({
      where: { id },
      relations: ['parent'],
    });
    if (!localite) {
      const lang = I18nContext.current()?.lang;
      throw new NotFoundException(
        this.i18n.t('geographie.localiteIntrouvable', { lang }),
      );
    }
    return localite;
  }

  async findEnfants(id: string, inclureInactives = false): Promise<Localite[]> {
    await this.findOne(id); // 404 explicite si le parent n'existe pas
    const qb = this.repo
      .createQueryBuilder('l')
      .where('l.parentId = :id', { id })
      .orderBy('l.nom', 'ASC');
    if (!inclureInactives) this.filtrerActives(qb);
    return qb.getMany();
  }

  // ── Écriture ──────────────────────────────────────────────────────────────

  /**
   * Cohérence hiérarchique (§10) : le parent doit exister et être du type
   * immédiatement supérieur ; une REGION n'a pas de parent.
   */
  private async resoudreParent(
    manager: EntityManager,
    type: TypeLocalite,
    parentId: string | null | undefined,
  ): Promise<Localite | null> {
    const lang = I18nContext.current()?.lang;

    if (!parentId) {
      if (exigeUnParent(type)) {
        throw new BadRequestException(
          this.i18n.t('geographie.parentTypeRequis', {
            lang,
            args: { type, typeAttendu: parentsAttendus(type) },
          }),
        );
      }
      return null;
    }

    if (!exigeUnParent(type)) {
      throw new BadRequestException(
        this.i18n.t('geographie.regionSansParent', { lang }),
      );
    }

    const parent = await manager.findOne(Localite, { where: { id: parentId } });
    if (!parent)
      throw new BadRequestException(
        this.i18n.t('geographie.localiteParenteIntrouvable', { lang }),
      );
    if (!parentAcceptable(type, parent.type)) {
      throw new BadRequestException(
        this.i18n.t('geographie.incoherenceHierarchique', {
          lang,
          args: {
            type,
            typeAttendu: parentsAttendus(type),
            parentType: parent.type,
          },
        }),
      );
    }
    return parent;
  }

  /** Un point {lat,lng} n'est pas une valeur `geometry` valide pour un save() direct. */
  private async ecrireGeometrie(
    manager: EntityManager,
    id: string,
    point: PointGeoDto,
  ): Promise<void> {
    await manager.query(
      'UPDATE localites SET geometrie = ST_SetSRID(ST_MakePoint($1, $2), 4326) WHERE id = $3',
      [point.lng, point.lat, id],
    );
  }

  async create(dto: CreateLocaliteDto): Promise<Localite> {
    return this.dataSource.transaction(async (manager) => {
      const lang = I18nContext.current()?.lang;
      if (dto.codeSource) {
        const doublon = await manager.findOne(Localite, {
          where: { codeSource: dto.codeSource },
        });
        if (doublon) {
          throw new ConflictException(
            this.i18n.t('geographie.codeSourceDejaUtilise', {
              lang,
              args: { codeSource: dto.codeSource },
            }),
          );
        }
      }

      const parent = await this.resoudreParent(manager, dto.type, dto.parentId);

      // Identifiant généré côté applicatif pour pouvoir calculer le chemin
      // matérialisé avant l'insertion, en une seule écriture.
      const id = randomUUID();
      const localite = manager.create(Localite, {
        id,
        nom: dto.nom,
        type: dto.type,
        codeSource: dto.codeSource,
        parentId: parent?.id ?? null,
        cheminHierarchique: construireChemin(parent?.cheminHierarchique, id),
        validiteDebut: dto.validiteDebut ?? null,
        validiteFin: null,
      });
      await manager.save(localite);

      if (dto.geometrie) await this.ecrireGeometrie(manager, id, dto.geometrie);

      return manager.findOneOrFail(Localite, { where: { id } });
    });
  }

  async update(id: string, dto: UpdateLocaliteDto): Promise<Localite> {
    return this.dataSource.transaction(async (manager) => {
      const lang = I18nContext.current()?.lang;
      const localite = await manager.findOne(Localite, { where: { id } });
      if (!localite)
        throw new NotFoundException(
          this.i18n.t('geographie.localiteIntrouvable', { lang }),
        );

      if (dto.codeSource && dto.codeSource !== localite.codeSource) {
        const doublon = await manager.findOne(Localite, {
          where: { codeSource: dto.codeSource },
        });
        if (doublon && doublon.id !== id) {
          throw new ConflictException(
            this.i18n.t('geographie.codeSourceDejaUtilise', {
              lang,
              args: { codeSource: dto.codeSource },
            }),
          );
        }
      }

      const typeCible = dto.type ?? localite.type;
      const changeParent =
        dto.parentId !== undefined && dto.parentId !== localite.parentId;
      const changeType = dto.type !== undefined && dto.type !== localite.type;

      if (changeParent || changeType) {
        const parentId = changeParent ? dto.parentId : localite.parentId;
        if (parentId === id) {
          throw new BadRequestException(
            this.i18n.t('geographie.parentSoiMeme', { lang }),
          );
        }
        const parent = await this.resoudreParent(manager, typeCible, parentId);
        // Interdit de rattacher un nœud sous l'un de ses propres descendants :
        // le chemin matérialisé du candidat contiendrait celui du nœud déplacé.
        if (
          parent &&
          `${parent.cheminHierarchique}.`.startsWith(
            `${localite.cheminHierarchique}.`,
          )
        ) {
          throw new BadRequestException(
            this.i18n.t('geographie.rattachementDescendant', { lang }),
          );
        }
        const ancienChemin = localite.cheminHierarchique;
        const nouveauChemin = construireChemin(parent?.cheminHierarchique, id);
        localite.parentId = parent?.id ?? null;
        localite.cheminHierarchique = nouveauChemin;

        // Propagation aux descendants : on réécrit le préfixe de leur chemin.
        if (ancienChemin && ancienChemin !== nouveauChemin) {
          await manager.query(
            `UPDATE localites
             SET "cheminHierarchique" = $1 || substring("cheminHierarchique" from $2)
             WHERE "cheminHierarchique" LIKE $3`,
            [nouveauChemin, ancienChemin.length + 1, `${ancienChemin}.%`],
          );
        }
      }

      if (dto.nom !== undefined) localite.nom = dto.nom;
      if (dto.type !== undefined) localite.type = dto.type;
      if (dto.codeSource !== undefined) localite.codeSource = dto.codeSource;
      if (dto.validiteDebut !== undefined)
        localite.validiteDebut = dto.validiteDebut ?? null;

      await manager.save(localite);
      if (dto.geometrie) await this.ecrireGeometrie(manager, id, dto.geometrie);

      return manager.findOneOrFail(Localite, { where: { id } });
    });
  }

  /**
   * Désactivation : pose `validiteFin`. Pas de DELETE physique — la hiérarchie
   * est versionnée et référencée par les fiches ASCp existantes.
   */
  async desactiver(id: string, dto: DesactiverLocaliteDto): Promise<Localite> {
    const lang = I18nContext.current()?.lang;
    const localite = await this.repo.findOne({ where: { id } });
    if (!localite)
      throw new NotFoundException(
        this.i18n.t('geographie.localiteIntrouvable', { lang }),
      );

    const date = dto.validiteFin ?? AUJOURDHUI();

    const qbEnfants = this.repo
      .createQueryBuilder('l')
      .where('l.parentId = :id', { id });
    this.filtrerActives(qbEnfants);
    const enfantsActifs = await qbEnfants.getCount();

    if (enfantsActifs > 0) {
      throw new ConflictException(
        this.i18n.t('geographie.desactivationEnfantsActifs', {
          lang,
          args: { enfantsActifs },
        }),
      );
    }

    localite.validiteFin = date;
    return this.repo.save(localite);
  }

  /**
   * Réactivation symétrique de `desactiver` : efface `validiteFin`. Contraire-
   * ment à la désactivation, ce n'est pas la présence d'enfants actifs qui
   * pose problème (une localité active a le droit d'avoir des enfants
   * inactifs), mais l'état du *parent* : réactiver un nœud sous un parent
   * encore désactivé recréerait une branche active sans chemin d'accès actif
   * jusqu'à la racine. On exige donc que le parent (s'il existe) soit déjà
   * actif — à défaut, on demande de le réactiver d'abord, du haut vers le bas.
   */
  async reactiver(id: string): Promise<Localite> {
    const lang = I18nContext.current()?.lang;
    const localite = await this.repo.findOne({ where: { id } });
    if (!localite)
      throw new NotFoundException(
        this.i18n.t('geographie.localiteIntrouvable', { lang }),
      );

    const aujourdhui = AUJOURDHUI();
    if (!localite.validiteFin || localite.validiteFin >= aujourdhui) {
      throw new ConflictException(
        this.i18n.t('geographie.localiteDejaActive', { lang }),
      );
    }

    if (localite.parentId) {
      const parent = await this.repo.findOne({
        where: { id: localite.parentId },
      });
      if (parent?.validiteFin && parent.validiteFin < aujourdhui) {
        throw new ConflictException(
          this.i18n.t('geographie.reactivationParentInactif', { lang }),
        );
      }
    }

    localite.validiteFin = null;
    return this.repo.save(localite);
  }

  // ── Import CSV (§10 « Importation ») ──────────────────────────────────────

  /**
   * Rapprochement idempotent par `codeSource`. Le fichier est traité en une
   * transaction, trié par niveau hiérarchique pour que les parents soient créés
   * avant leurs enfants. Une ligne invalide est rejetée individuellement et
   * n'interrompt jamais le reste du fichier.
   */
  async importerCsv(
    contenu: Buffer,
    mode: ModeImport = ModeImport.UPSERT,
  ): Promise<RapportImport> {
    const lang = I18nContext.current()?.lang;
    const lignes = lireCsv(contenu.toString('utf8'));
    if (lignes.length === 0) {
      throw new BadRequestException(
        this.i18n.t('geographie.csvVide', { lang }),
      );
    }

    const entete = lignes[0].map((c) => c.trim());
    const manquantes = COLONNES_IMPORT.filter(
      (c) => c !== 'validiteDebut' && !entete.includes(c),
    );
    if (manquantes.length > 0) {
      throw new BadRequestException(
        this.i18n.t('geographie.csvColonnesManquantes', {
          lang,
          args: {
            manquantes: manquantes.join(', '),
            attendu: COLONNES_IMPORT.join(','),
          },
        }),
      );
    }
    const indexDe = (colonne: string) => entete.indexOf(colonne);

    const rejets: RejetImport[] = [];
    type LigneImport = {
      ligne: number;
      type: TypeLocalite;
      nom: string;
      codeSource: string;
      parentCodeSource: string | null;
      validiteDebut: string | null;
    };
    const valides: LigneImport[] = [];

    // Passe 1 — validation purement syntaxique, ligne par ligne.
    for (let i = 1; i < lignes.length; i++) {
      const numero = i + 1; // numéro de ligne dans le fichier, en-tête comprise
      const cells = lignes[i];
      if (cells.every((c) => c.trim() === '')) continue; // ligne vide ignorée

      const valeur = (colonne: string) =>
        (cells[indexDe(colonne)] ?? '').trim();

      const type = valeur('type').toUpperCase();
      const nom = valeur('nom');
      const codeSource = valeur('codeSource');
      const parentCodeSource = valeur('parentCodeSource');
      const validiteDebut = valeur('validiteDebut');

      if (!Object.values(TypeLocalite).includes(type as TypeLocalite)) {
        rejets.push({
          ligne: numero,
          motif: `Type "${type}" inconnu (attendu : ${Object.values(TypeLocalite).join(', ')})`,
        });
        continue;
      }
      if (!nom) {
        rejets.push({ ligne: numero, motif: 'Colonne "nom" vide' });
        continue;
      }
      if (!codeSource) {
        rejets.push({
          ligne: numero,
          motif: 'Colonne "codeSource" vide — le rapprochement est impossible',
        });
        continue;
      }
      const typeLocalite = type as TypeLocalite;
      if (exigeUnParent(typeLocalite) && !parentCodeSource) {
        rejets.push({
          ligne: numero,
          motif: `Colonne "parentCodeSource" vide alors qu'une localité de type ${typeLocalite} exige un parent de type ${parentsAttendus(typeLocalite)}`,
        });
        continue;
      }

      valides.push({
        ligne: numero,
        type: typeLocalite,
        nom,
        codeSource,
        parentCodeSource: parentCodeSource || null,
        validiteDebut: validiteDebut || null,
      });
    }

    // Passe 2 — tri par niveau hiérarchique : les parents avant les enfants.
    valides.sort((a, b) => niveauDe(a.type) - niveauDe(b.type));

    let crees = 0;
    let misAJour = 0;
    let ignores = 0;

    await this.dataSource.transaction(async (manager) => {
      const parCode = new Map<string, Localite>();
      const charger = async (code: string): Promise<Localite | null> => {
        const enCache = parCode.get(code);
        if (enCache) return enCache;
        const trouve = await manager.findOne(Localite, {
          where: { codeSource: code },
        });
        if (trouve) parCode.set(code, trouve);
        return trouve;
      };

      // Un point de sauvegarde par ligne : sans lui, la première erreur
      // remontée par PostgreSQL (violation d'unicité, contrainte FK) avorte
      // toute la transaction. Les requêtes suivantes échoueraient alors en
      // « current transaction is aborted », chaque ligne restante partirait en
      // rejet, et le COMMIT final serait silencieusement transformé en
      // ROLLBACK : l'API annoncerait des milliers de créations sans qu'aucune
      // ligne ne soit persistée.
      const runner = manager.queryRunner;

      for (const ligne of valides) {
        const pointDeReprise = `import_ligne_${ligne.ligne}`;
        await runner?.query(`SAVEPOINT "${pointDeReprise}"`);
        let ligneEnErreur = false;
        try {
          let parent: Localite | null = null;
          if (ligne.parentCodeSource) {
            parent = await charger(ligne.parentCodeSource);
            if (!parent) {
              rejets.push({
                ligne: ligne.ligne,
                motif: `Parent "${ligne.parentCodeSource}" introuvable — absent de la base et du fichier (ou lui-même rejeté)`,
              });
              continue;
            }
            if (!parentAcceptable(ligne.type, parent.type)) {
              rejets.push({
                ligne: ligne.ligne,
                motif: `Incohérence hiérarchique : parent "${ligne.parentCodeSource}" de type ${parent.type}, attendu ${parentsAttendus(ligne.type)}`,
              });
              continue;
            }
          }

          const existante = await charger(ligne.codeSource);

          if (existante) {
            if (mode === ModeImport.CREATION) {
              ignores++;
              continue;
            }
            existante.nom = ligne.nom;
            existante.type = ligne.type;
            existante.parentId = parent?.id ?? null;
            existante.cheminHierarchique = construireChemin(
              parent?.cheminHierarchique,
              existante.id,
            );
            if (ligne.validiteDebut)
              existante.validiteDebut = ligne.validiteDebut;
            await manager.save(existante);
            parCode.set(ligne.codeSource, existante);
            misAJour++;
            continue;
          }

          if (mode === ModeImport.MISE_A_JOUR) {
            ignores++;
            continue;
          }

          const id = randomUUID();
          const creee = manager.create(Localite, {
            id,
            nom: ligne.nom,
            type: ligne.type,
            codeSource: ligne.codeSource,
            parentId: parent?.id ?? null,
            cheminHierarchique: construireChemin(
              parent?.cheminHierarchique,
              id,
            ),
            validiteDebut: ligne.validiteDebut,
            validiteFin: null,
          });
          await manager.save(creee);
          parCode.set(ligne.codeSource, creee);
          crees++;
        } catch (erreur) {
          ligneEnErreur = true;
          // Ramène la transaction à l'état d'avant la ligne fautive : les
          // lignes déjà traitées restent acquises, les suivantes peuvent
          // continuer à écrire.
          await runner?.query(`ROLLBACK TO SAVEPOINT "${pointDeReprise}"`);
          // L'entité mise en cache par cette ligne n'existe plus en base après
          // le retour arrière : la retirer, sinon elle servirait de parent à
          // une ligne suivante et provoquerait une violation de clé étrangère.
          parCode.delete(ligne.codeSource);
          rejets.push({
            ligne: ligne.ligne,
            motif:
              erreur instanceof Error ? erreur.message : 'Erreur inattendue',
          });
        } finally {
          // `finally` s'exécute aussi sur les `continue` du corps (lignes
          // rejetées ou ignorées), qui laisseraient sinon un point de reprise
          // ouvert par ligne. Relâcher après un retour arrière serait en
          // revanche une erreur SQL, d'où le garde.
          if (!ligneEnErreur) {
            await runner?.query(`RELEASE SAVEPOINT "${pointDeReprise}"`);
          }
        }
      }
    });

    rejets.sort((a, b) => a.ligne - b.ligne);
    return { crees, misAJour, ignores, rejets };
  }
}
