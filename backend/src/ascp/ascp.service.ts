import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import { Repository, ILike, DataSource } from 'typeorm';
import { Ascp, StatutASC } from './entities/ascp.entity';
import { CategorieAscp } from './entities/categorie-ascp.entity';
import { ParcoursFormation } from './entities/parcours-formation.entity';
import { Activite } from './entities/activite.entity';
import { Supervision } from './entities/supervision.entity';
import { Contrat } from './entities/contrat.entity';
import { DifficulteRencontree } from './entities/difficulte-rencontree.entity';
import { ZoneIntervention } from './entities/zone-intervention.entity';
import { CreateAscpDto } from './dto/create-ascp.dto';
import { QueryAscpDto } from './dto/query-ascp.dto';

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
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async create(dto: CreateAscpDto, creeParId: string): Promise<Ascp> {
    if (dto.numeroCNI) {
      const exists = await this.repo.findOne({
        where: { numeroCNI: dto.numeroCNI },
      });
      if (exists)
        throw new ConflictException(
          'Numéro de CNI déjà enregistré pour un autre ASCp',
        );
    }

    const ascp = this.repo.create({ ...dto, creeParId });
    await this.repo.save(ascp);

    // Identifiant unique national (§10) : généré après insertion via la
    // séquence Postgres dédiée plutôt qu'en mémoire applicative, pour
    // garantir l'unicité sous écritures concurrentes (voir migration
    // InitExtensionsAndSequences et docs/analyse-technique-modele-domaine-ASCp.md §5).
    ascp.codeAscp = await this.genererCodeAscp();
    return this.repo.save(ascp);
  }

  private async genererCodeAscp(): Promise<string> {
    const [{ nextval }] = await this.dataSource.query<{ nextval: string }[]>(
      "SELECT nextval('ascp_code_seq')::text AS nextval",
    );
    const annee = new Date().getFullYear();
    return `ASCP-${annee}-${nextval.padStart(6, '0')}`;
  }

  async findAll(query: QueryAscpDto) {
    const { search, structureRattachementActuelleId, statut, region, sexe, page, limit } =
      query;
    const where: any[] = [];

    const base: Record<string, any> = {};
    if (structureRattachementActuelleId)
      base.structureRattachementActuelleId = structureRattachementActuelleId;
    if (statut) base.statutFonctionnel = statut;
    if (region) base.adresse = { region };
    if (sexe) base.sexe = sexe;

    if (search) {
      where.push({ ...base, nomComplet: ILike(`%${search}%`) });
      where.push({ ...base, prenom: ILike(`%${search}%`) });
      where.push({ ...base, codeAscp: ILike(`%${search}%`) });
    } else {
      where.push(base);
    }

    const [data, total] = await this.repo.findAndCount({
      where,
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

  async findOne(id: string): Promise<Ascp> {
    const ascp = await this.repo.findOne({
      where: { id },
      relations: ['structureRattachementActuelle'],
    });
    if (!ascp) throw new NotFoundException('ASCp introuvable');
    return ascp;
  }

  async findOneDetail(id: string): Promise<Record<string, unknown>> {
    const ascp = await this.repo.findOne({
      where: { id },
      relations: ['structureRattachementActuelle'],
    });
    if (!ascp) throw new NotFoundException('ASCp introuvable');

    const [categories, parcoursFormation, activites, supervisions, contrats, difficultes, zonesIntervention] =
      await Promise.all([
        this.categorieRepo.find({ where: { ascpId: id }, order: { anneeDebut: 'ASC' } }),
        this.parcoursRepo.findOne({
          where: { ascpId: id },
          relations: ['validations', 'validations.moduleFormation'],
        }),
        this.activiteRepo.find({ where: { ascpId: id }, order: { periode: 'DESC' } }),
        this.supervisionRepo.find({ where: { ascpId: id }, order: { dateDerniereSupervision: 'DESC' } }),
        this.contratRepo.find({ where: { ascpId: id }, order: { debutPriseEnCharge: 'DESC' } }),
        this.difficulteRepo.find({ where: { ascpId: id } }),
        this.zoneRepo.find({ where: { ascpId: id }, relations: ['localite'] }),
      ]);

    return {
      ...ascp,
      categories,
      parcoursFormation,
      activites,
      supervisions,
      contrats,
      difficultes,
      zonesIntervention,
    };
  }

  async update(
    id: string,
    dto: Partial<CreateAscpDto>,
    valideParId: string,
  ): Promise<Ascp> {
    const ascp = await this.findOne(id);
    Object.assign(ascp, dto, { valideParId });
    return this.repo.save(ascp);
  }

  /**
   * Change le statut fonctionnel avec date d'effet (§6.5). Le cycle de vie
   * ne prévoit pas de suppression physique — un ASCp inactif ou décédé reste
   * consultable dans l'historique.
   */
  async valider(id: string, valideParId: string): Promise<Ascp> {
    const ascp = await this.findOne(id);
    ascp.valide = true;
    ascp.valideParId = valideParId;
    return this.repo.save(ascp);
  }

  async rejeter(id: string, valideParId: string): Promise<Ascp> {
    const ascp = await this.findOne(id);
    ascp.valide = false;
    ascp.valideParId = valideParId;
    return this.repo.save(ascp);
  }

  async changerStatut(
    id: string,
    statut: StatutASC,
    dateEffet: string,
    valideParId: string,
  ): Promise<Ascp> {
    const ascp = await this.findOne(id);
    ascp.statutFonctionnel = statut;
    ascp.dateEffetStatut = dateEffet;
    ascp.valideParId = valideParId;
    return this.repo.save(ascp);
  }

  async stats() {
    const total = await this.repo.count();
    const actifs = await this.repo.count({
      where: { statutFonctionnel: StatutASC.ACTIF },
    });

    const parRegionRaw = await this.repo
      .createQueryBuilder('a')
      .select('a.adresse_region', 'region')
      .addSelect('COUNT(*)', 'count')
      .where('a.adresse_region IS NOT NULL')
      .groupBy('a.adresse_region')
      .orderBy('count', 'DESC')
      .getRawMany<{ region: string; count: string }>();

    return { total, actifs, inactifs: total - actifs, parRegion: parRegionRaw };
  }
}
