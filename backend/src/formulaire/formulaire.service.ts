import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { Ascp } from '../ascp/entities/ascp.entity';
import { User } from '../users/entities/user.entity';
import {
  DefinitionChamp,
  ErreurChamp,
  SectionFormulaire,
  TypeChamp,
  ValeursChamps,
  estVide,
  verifierDefinition,
} from './champs-personnalises';
import {
  ConfigurerChampBaseDto,
  CreerChampDto,
  ModifierChampDto,
  ReordonnerChampsDto,
} from './dto/champ-formulaire.dto';
import {
  CHAMPS_BASE,
  CHAMP_BASE_PAR_CLE,
  controlerChampsBase,
  listePossible,
  valeursConditionnables,
  verifierConfigBase,
} from './champs-base';
import { ChampBaseConfig } from './entities/champ-base-config.entity';
import { ChampFormulaire } from './entities/champ-formulaire.entity';
import { FormulaireVersion } from './entities/formulaire-version.entity';

const ORDRE_SECTIONS = Object.values(SectionFormulaire);
const TYPES_UNIQUES = new Set([
  TypeChamp.TEXTE,
  TypeChamp.NOMBRE,
  TypeChamp.DATE,
  TypeChamp.LISTE,
]);

interface Etat {
  version: number;
  champs: ChampFormulaire[];
  bases: ChampBaseConfig[];
  chargeLe: number;
}

/**
 * Durée de vie de l'état en mémoire. Toute écriture par ce service le réaligne
 * aussitôt ; l'expiration couvre le reste (autre instance du serveur, correction
 * directe en base) sans attendre un redémarrage.
 */
const DUREE_ETAT_MS = 30_000;

/**
 * Formulaire modifiable : champs personnalisés ajoutés par l'administrateur.
 *
 * Chaque modification crée une version, conservée. Un champ n'est jamais
 * supprimé, seulement désactivé, et ses données restent en base. L'état courant
 * est gardé en mémoire (il est lu à chaque enregistrement de fiche) et se
 * réaligne à chaque écriture.
 */
@Injectable()
export class FormulaireService {
  private etat: Etat | null = null;

  constructor(
    @InjectRepository(ChampFormulaire)
    private readonly champs: Repository<ChampFormulaire>,
    @InjectRepository(ChampBaseConfig)
    private readonly basesRepo: Repository<ChampBaseConfig>,
    @InjectRepository(FormulaireVersion)
    private readonly versions: Repository<FormulaireVersion>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  // ---------------------------------------------------------------------
  // Lecture
  // ---------------------------------------------------------------------

  private async charger(): Promise<Etat> {
    if (this.etat && Date.now() - this.etat.chargeLe < DUREE_ETAT_MS)
      return this.etat;
    const tous = await this.champs.find();
    const bases = await this.basesRepo.find();
    tous.sort(
      (a, b) =>
        ORDRE_SECTIONS.indexOf(a.section) - ORDRE_SECTIONS.indexOf(b.section) ||
        a.ordre - b.ordre ||
        a.createdAt.getTime() - b.createdAt.getTime(),
    );
    const derniere = await this.versions
      .createQueryBuilder('v')
      .select('COALESCE(MAX(v.numero), 0)', 'max')
      .getRawOne<{ max: string }>();
    this.etat = {
      version: Number(derniere?.max ?? 0),
      champs: tous,
      bases,
      chargeLe: Date.now(),
    };
    return this.etat;
  }

  private invalider(): void {
    this.etat = null;
  }

  async versionCourante(): Promise<number> {
    return (await this.charger()).version;
  }

  /** Champs actifs, dans l'ordre du formulaire : ce que voient les utilisateurs. */
  async lire(): Promise<{
    version: number;
    champs: ChampFormulaire[];
    base: ChampBaseConfig[];
  }> {
    const { version, champs, bases } = await this.charger();
    return { version, champs: champs.filter((c) => c.actif), base: bases };
  }

  /** Tous les champs, désactivés compris : l'écran d'administration. */
  async lireAdmin(): Promise<{ version: number; champs: ChampFormulaire[] }> {
    const { version, champs } = await this.charger();
    return { version, champs };
  }

  /** Définitions pour la validation des valeurs d'une fiche (champs désactivés compris). */
  async definitions(): Promise<DefinitionChamp[]> {
    const { champs } = await this.charger();
    return champs.map((c) => ({
      cle: c.cle,
      type: c.type,
      obligatoire: c.obligatoire,
      valeurUnique: c.valeurUnique,
      actif: c.actif,
      options: c.options,
      condition: c.condition,
    }));
  }

  /**
   * Champs à valeur unique déjà portés par une autre fiche. `exceptId` : la fiche
   * en cours de modification, qui peut garder sa propre valeur.
   */
  async verifierUnicite(
    definitions: DefinitionChamp[],
    valeurs: ValeursChamps,
    exceptId?: string,
  ): Promise<ErreurChamp[]> {
    const erreurs: ErreurChamp[] = [];
    for (const [cle, valeur] of Object.entries(valeurs)) {
      const def = definitions.find((d) => d.cle === cle);
      if (!def?.valeurUnique || estVide(valeur)) continue;
      const [{ existe }] = await this.dataSource.query<{ existe: boolean }[]>(
        `SELECT EXISTS (
           SELECT 1 FROM "ascp"
           WHERE "champsPersonnalises" -> $1::text = $2::jsonb
             AND ($3::uuid IS NULL OR "id" <> $3::uuid)
         ) AS existe`,
        [cle, JSON.stringify(valeur), exceptId ?? null],
      );
      if (existe)
        erreurs.push({
          cle,
          message: 'Cette valeur est déjà portée par une autre fiche',
        });
    }
    return erreurs;
  }

  // ---------------------------------------------------------------------
  // Écriture
  // ---------------------------------------------------------------------

  private clesReservees(): Set<string> {
    return new Set(
      this.dataSource
        .getMetadata(Ascp)
        .columns.map((c) => c.propertyName)
        .concat('champsPersonnalises', ...CHAMPS_BASE.map((c) => c.cle)),
    );
  }

  private refuser(problemes: string[]): never {
    throw new BadRequestException(problemes.join(' ; '));
  }

  /** Enregistre une version : instantané de tous les champs après la modification. */
  private async creerVersion(
    manager: EntityManager,
    auteurId: string,
    changement: string,
    motif?: string,
  ): Promise<void> {
    const tous = await manager.find(ChampFormulaire);
    tous.sort(
      (a, b) =>
        ORDRE_SECTIONS.indexOf(a.section) - ORDRE_SECTIONS.indexOf(b.section) ||
        a.ordre - b.ordre,
    );
    const bases = await manager.find(ChampBaseConfig);
    const [{ suivant }] = await manager.query<{ suivant: number }[]>(
      `SELECT COALESCE(MAX("numero"), 0) + 1 AS suivant FROM "formulaire_versions"`,
    );
    await manager.save(
      manager.create(FormulaireVersion, {
        numero: Number(suivant),
        changement: changement.slice(0, 300),
        motif: motif?.trim() || null,
        definition: JSON.parse(JSON.stringify(tous)) as Record<
          string,
          unknown
        >[],
        base: JSON.parse(JSON.stringify(bases)) as Record<string, unknown>[],
        auteurId,
      }),
    );
  }

  async creer(dto: CreerChampDto, auteurId: string): Promise<ChampFormulaire> {
    const { champs } = await this.charger();
    if (champs.some((c) => c.cle === dto.cle))
      throw new ConflictException(
        `Un champ d'identifiant « ${dto.cle} » existe déjà (même désactivé)`,
      );
    const options = (dto.options ?? []).map((o) => ({ ...o }));
    const condition = dto.condition ?? null;
    this.verifierOuRefuser(
      { cle: dto.cle, type: dto.type, options, condition },
      champs,
    );
    if (dto.valeurUnique && !TYPES_UNIQUES.has(dto.type))
      this.refuser(['Ce type de champ ne peut pas être « à valeur unique »']);

    const ordre =
      dto.ordre ??
      Math.max(
        -1,
        ...champs.filter((c) => c.section === dto.section).map((c) => c.ordre),
      ) + 1;

    const cree = await this.dataSource.transaction(async (manager) => {
      const champ = await manager.save(
        manager.create(ChampFormulaire, {
          cle: dto.cle,
          libelle: dto.libelle.trim(),
          libelleEn: dto.libelleEn?.trim() || null,
          aide: dto.aide?.trim() || null,
          section: dto.section,
          type: dto.type,
          obligatoire: dto.obligatoire ?? false,
          valeurUnique: dto.valeurUnique ?? false,
          reporting: dto.reporting ?? false,
          options,
          condition,
          ordre,
          actif: true,
          creeParId: auteurId,
          modifieParId: auteurId,
        }),
      );
      await this.creerVersion(
        manager,
        auteurId,
        `Ajout du champ « ${champ.libelle} »`,
        dto.motif,
      );
      return champ;
    });
    this.invalider();
    return cree;
  }

  private verifierOuRefuser(
    def: Pick<DefinitionChamp, 'cle' | 'type' | 'options' | 'condition'>,
    existants: ChampFormulaire[],
  ): void {
    const problemes = verifierDefinition(
      def,
      existants
        .filter((c) => c.cle !== def.cle)
        .map((c) => ({
          cle: c.cle,
          type: c.type,
          options: c.options,
          condition: c.condition,
        })),
      this.clesReservees(),
      (cle) => {
        const def = CHAMP_BASE_PAR_CLE.get(cle);
        if (!def) return null;
        return valeursConditionnables(
          def,
          this.etat?.bases.find((b) => b.cle === cle),
        );
      },
    );
    if (problemes.length) this.refuser(problemes);
  }

  private async trouver(id: string): Promise<ChampFormulaire> {
    const champ = (await this.charger()).champs.find((c) => c.id === id);
    if (!champ) throw new NotFoundException('Champ introuvable');
    return champ;
  }

  /** Fiches qui portent encore cette valeur de liste. */
  private async fichesAvecValeur(
    champ: ChampFormulaire,
    valeur: string,
  ): Promise<number> {
    const [{ n }] = await this.dataSource.query<{ n: string }[]>(
      champ.type === TypeChamp.LISTE_MULTIPLE
        ? `SELECT count(*) AS n FROM "ascp" WHERE "champsPersonnalises" -> $1::text @> to_jsonb($2::text)`
        : `SELECT count(*) AS n FROM "ascp" WHERE "champsPersonnalises" ->> $1::text = $2`,
      [champ.cle, valeur],
    );
    return Number(n);
  }

  async modifier(
    id: string,
    dto: ModifierChampDto,
    auteurId: string,
  ): Promise<ChampFormulaire> {
    const champ = await this.trouver(id);
    const { champs } = await this.charger();

    const options =
      dto.options !== undefined
        ? dto.options.map((o) => ({ ...o }))
        : champ.options;
    const condition =
      dto.condition !== undefined ? dto.condition : champ.condition;
    this.verifierOuRefuser(
      { cle: champ.cle, type: champ.type, options, condition },
      champs,
    );

    // Retirer une valeur de liste encore utilisée laisserait des fiches avec une valeur orpheline.
    if (dto.options !== undefined) {
      for (const ancienne of champ.options) {
        if (options.some((o) => o.valeur === ancienne.valeur)) continue;
        const n = await this.fichesAvecValeur(champ, ancienne.valeur);
        if (n > 0)
          this.refuser([
            `La valeur « ${ancienne.libelle} » est portée par ${n} fiche(s) : elle ne peut pas être retirée`,
          ]);
      }
    }

    const valeurUnique = dto.valeurUnique ?? champ.valeurUnique;
    if (valeurUnique && !TYPES_UNIQUES.has(champ.type))
      this.refuser(['Ce type de champ ne peut pas être « à valeur unique »']);
    if (valeurUnique && !champ.valeurUnique) {
      const [{ doublon }] = await this.dataSource.query<{ doublon: boolean }[]>(
        `SELECT EXISTS (
           SELECT 1 FROM "ascp" WHERE jsonb_exists("champsPersonnalises", $1::text)
           GROUP BY "champsPersonnalises" -> $1::text HAVING count(*) > 1
         ) AS doublon`,
        [champ.cle],
      );
      if (doublon)
        this.refuser([
          'Des fiches portent déjà la même valeur : impossible de rendre ce champ unique',
        ]);
    }

    const modifie = await this.dataSource.transaction(async (manager) => {
      Object.assign(champ, {
        libelle: dto.libelle?.trim() ?? champ.libelle,
        libelleEn:
          dto.libelleEn !== undefined
            ? dto.libelleEn?.trim() || null
            : champ.libelleEn,
        aide: dto.aide !== undefined ? dto.aide?.trim() || null : champ.aide,
        section: dto.section ?? champ.section,
        obligatoire: dto.obligatoire ?? champ.obligatoire,
        valeurUnique,
        reporting: dto.reporting ?? champ.reporting,
        options,
        condition,
        ordre: dto.ordre ?? champ.ordre,
        modifieParId: auteurId,
      });
      const enregistre = await manager.save(champ);
      await this.creerVersion(
        manager,
        auteurId,
        `Modification du champ « ${enregistre.libelle} »`,
        dto.motif,
      );
      return enregistre;
    });
    this.invalider();
    return modifie;
  }

  /** Désactive ou réactive un champ. Ses données ne sont jamais supprimées. */
  async activer(
    id: string,
    actif: boolean,
    auteurId: string,
    motif?: string,
  ): Promise<ChampFormulaire> {
    const champ = await this.trouver(id);
    const { champs } = await this.charger();
    if (!actif) {
      const dependants = champs.filter(
        (c) => c.actif && c.condition?.cle === champ.cle,
      );
      if (dependants.length)
        this.refuser([
          `Ces champs dépendent de celui-ci et ne s'afficheraient plus : ${dependants
            .map((d) => `« ${d.libelle} »`)
            .join(', ')}`,
        ]);
    } else if (champ.condition) {
      const cible = champs.find((c) => c.cle === champ.condition?.cle);
      if (!cible?.actif)
        this.refuser([
          `Le champ « ${cible?.libelle ?? champ.condition.cle} », dont celui-ci dépend, est désactivé`,
        ]);
    }
    if (champ.actif === actif) return champ;

    const resultat = await this.dataSource.transaction(async (manager) => {
      champ.actif = actif;
      champ.modifieParId = auteurId;
      const enregistre = await manager.save(champ);
      await this.creerVersion(
        manager,
        auteurId,
        `${actif ? 'Réactivation' : 'Désactivation'} du champ « ${enregistre.libelle} »`,
        motif,
      );
      return enregistre;
    });
    this.invalider();
    return resultat;
  }

  async reordonner(
    dto: ReordonnerChampsDto,
    auteurId: string,
  ): Promise<{ version: number; champs: ChampFormulaire[] }> {
    const { champs } = await this.charger();
    const connus = new Set(champs.map((c) => c.id));
    const inconnu = dto.ids.find((id) => !connus.has(id));
    if (inconnu) throw new NotFoundException('Champ introuvable');
    if (new Set(dto.ids).size !== dto.ids.length)
      this.refuser(["Un champ figure plusieurs fois dans l'ordre demandé"]);

    await this.dataSource.transaction(async (manager) => {
      for (const [index, id] of dto.ids.entries())
        await manager.update(ChampFormulaire, { id }, { ordre: index });
      await this.creerVersion(
        manager,
        auteurId,
        'Réorganisation des champs',
        dto.motif,
      );
    });
    this.invalider();
    return this.lireAdmin();
  }

  // ---------------------------------------------------------------------
  // Champs de base
  // ---------------------------------------------------------------------

  /** Les champs de base du formulaire, avec le réglage éventuel de chacun. */
  async lireBase() {
    const { bases, version } = await this.charger();
    const parCle = new Map(bases.map((b) => [b.cle, b]));
    return {
      version,
      champs: CHAMPS_BASE.map((c) => ({
        ...c,
        listePossible: listePossible(c),
        /** Valeurs sur lesquelles ce champ peut commander l'affichage d'un autre ; `null` s'il ne s'y prête pas. */
        valeursCondition: valeursConditionnables(c, parCle.get(c.cle)),
        config: parCle.get(c.cle) ?? null,
      })),
    };
  }

  /** Régle un champ de base (libellé, aide, obligatoire, masquage, liste de valeurs). */
  async configurerBase(
    cle: string,
    dto: ConfigurerChampBaseDto,
    auteurId: string,
  ): Promise<ChampBaseConfig> {
    const def = CHAMP_BASE_PAR_CLE.get(cle);
    if (!def) throw new NotFoundException('Champ de base inconnu');
    const { bases } = await this.charger();
    const actuel = bases.find((b) => b.cle === cle);

    const options =
      dto.options !== undefined
        ? dto.options && dto.options.length
          ? dto.options.map((o) => ({ ...o }))
          : null
        : (actuel?.options ?? null);
    const obligatoire =
      dto.obligatoire !== undefined
        ? dto.obligatoire
        : (actuel?.obligatoire ?? null);
    const masque = dto.masque ?? actuel?.masque ?? false;
    const problemes = verifierConfigBase(def, { obligatoire, masque, options });
    if (problemes.length) this.refuser(problemes);

    const texte = (
      nouveau: string | null | undefined,
      ancien: string | null,
    ) => (nouveau !== undefined ? nouveau?.trim() || null : ancien);

    const resultat = await this.dataSource.transaction(async (manager) => {
      const config = manager.create(ChampBaseConfig, {
        cle,
        libelle: texte(dto.libelle, actuel?.libelle ?? null),
        libelleEn: texte(dto.libelleEn, actuel?.libelleEn ?? null),
        aide: texte(dto.aide, actuel?.aide ?? null),
        obligatoire,
        masque,
        options,
        modifieParId: auteurId,
      });
      const enregistre = await manager.save(config);
      await this.creerVersion(
        manager,
        auteurId,
        `Réglage du champ de base « ${cle} »`,
        dto.motif,
      );
      return enregistre;
    });
    this.invalider();
    return resultat;
  }

  /** Remet un champ de base dans l'état prévu par le code. */
  async reinitialiserBase(
    cle: string,
    auteurId: string,
    motif?: string,
  ): Promise<void> {
    if (!CHAMP_BASE_PAR_CLE.has(cle))
      throw new NotFoundException('Champ de base inconnu');
    await this.dataSource.transaction(async (manager) => {
      // `remove` (et non `delete`) pour que la réinitialisation laisse une trace au journal d'audit.
      const config = await manager.findOneBy(ChampBaseConfig, { cle });
      if (config) await manager.remove(config);
      await this.creerVersion(
        manager,
        auteurId,
        `Réinitialisation du champ de base « ${cle} »`,
        motif,
      );
    });
    this.invalider();
  }

  /**
   * Contrôle une fiche contre les réglages des champs de base (obligatoire à la
   * création, valeurs de liste, précision). Voir `controlerChampsBase`.
   */
  async verifierChampsBase(
    corps: unknown,
    creation: boolean,
    actuelles: Record<string, unknown>,
  ): Promise<ErreurChamp[]> {
    const { bases } = await this.charger();
    return controlerChampsBase(bases, corps, creation, actuelles);
  }

  /** Champs de base dont dépend l'affichage d'un champ personnalisé actif. */
  async clesBaseDesConditions(): Promise<string[]> {
    const { champs } = await this.charger();
    return [
      ...new Set(
        champs
          .filter((c) => c.actif && c.condition)
          .map((c) => c.condition!.cle)
          .filter((cle) => CHAMP_BASE_PAR_CLE.has(cle)),
      ),
    ];
  }

  /**
   * La valeur de la liste d'un champ de base demande-t-elle un texte de précision
   * (« Autres, à préciser ») ? Faux si le champ n'est pas une liste ou si la
   * valeur n'est pas dans la liste.
   */
  async precisionAttendue(cle: string, valeur: unknown): Promise<boolean> {
    const { bases } = await this.charger();
    const option = bases
      .find((b) => b.cle === cle)
      ?.options?.find((o) => o.valeur === valeur);
    return option?.precision === true;
  }

  // ---------------------------------------------------------------------
  // Historique
  // ---------------------------------------------------------------------

  async historique() {
    const versions = await this.versions.find({
      order: { numero: 'DESC' },
      select: {
        id: true,
        numero: true,
        changement: true,
        motif: true,
        auteurId: true,
        createdAt: true,
      },
    });
    const auteurs = await this.users.find({
      where: { id: In([...new Set(versions.map((v) => v.auteurId))]) },
      select: { id: true, nom: true, prenom: true, email: true },
    });
    const parId = new Map(auteurs.map((u) => [u.id, u]));
    return versions.map((v) => {
      const a = parId.get(v.auteurId);
      return {
        numero: v.numero,
        changement: v.changement,
        motif: v.motif,
        createdAt: v.createdAt,
        auteur: a ? `${a.prenom ?? ''} ${a.nom ?? ''}`.trim() || a.email : null,
      };
    });
  }

  async version(numero: number): Promise<FormulaireVersion> {
    const version = await this.versions.findOne({ where: { numero } });
    if (!version) throw new NotFoundException('Version introuvable');
    return version;
  }
}
