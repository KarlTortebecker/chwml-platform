import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { Localite, TypeLocalite } from './entities/localite.entity';
import { StructureSanitaire } from './entities/structure-sanitaire.entity';
import { CreateStructureDto } from './dto/create-structure.dto';
import { UpdateStructureDto } from './dto/update-structure.dto';
import { QueryStructureDto } from './dto/query-structure.dto';
import { DesactiverLocaliteDto } from './dto/desactiver-localite.dto';
import type { PointGeoDto } from './dto/create-localite.dto';

const AUJOURDHUI = (): string => new Date().toISOString().slice(0, 10);

/**
 * Formations sanitaires (FOSA) — §9 champs 28 à 32. Alimente le select
 * « FOSA de rattachement » du formulaire ASCp. Ces données viendront à terme
 * de la MFL (S16) ; le CRUD manuel couvre l'amorçage et les corrections.
 */
@Injectable()
export class StructuresService {
  constructor(
    @InjectRepository(StructureSanitaire)
    private readonly repo: Repository<StructureSanitaire>,
    @InjectRepository(Localite)
    private readonly localiteRepo: Repository<Localite>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async findAll(query: QueryStructureDto) {
    const { search, districtId, aireSanteId, inclureInactives, page, limit } =
      query;
    const p = page ?? 1;
    const l = limit ?? 20;

    const qb = this.repo
      .createQueryBuilder('s')
      .leftJoinAndSelect('s.localite', 'loc');

    if (search) {
      qb.andWhere('(s.nom ILIKE :search OR s.codeMfl ILIKE :search)', {
        search: `%${search}%`,
      });
    }
    if (!inclureInactives) {
      qb.andWhere('(s.validiteFin IS NULL OR s.validiteFin >= :aujourdhui)', {
        aujourdhui: AUJOURDHUI(),
      });
    }

    // Le rattachement district/aire de santé se déduit du chemin matérialisé de
    // la localité de la FOSA : pas de colonne dédiée à maintenir en double.
    const ancetre = districtId ?? aireSanteId;
    if (ancetre) {
      const type = districtId
        ? TypeLocalite.DISTRICT
        : TypeLocalite.AIRE_DE_SANTE;
      const racine = await this.localiteRepo.findOne({
        where: { id: ancetre },
      });
      if (!racine) {
        throw new BadRequestException(
          `${type === TypeLocalite.DISTRICT ? 'District' : 'Aire de santé'} introuvable`,
        );
      }
      qb.andWhere(
        '(loc."cheminHierarchique" = :chemin OR loc."cheminHierarchique" LIKE :prefixe)',
        {
          chemin: racine.cheminHierarchique,
          prefixe: `${racine.cheminHierarchique}.%`,
        },
      );
    }

    const [data, total] = await qb
      .orderBy('s.nom', 'ASC')
      .skip((p - 1) * l)
      .take(l)
      .getManyAndCount();

    return { data, total, page: p, limit: l, pages: Math.ceil(total / l) };
  }

  async findOne(id: string): Promise<StructureSanitaire> {
    const structure = await this.repo.findOne({
      where: { id },
      relations: ['localite'],
    });
    if (!structure)
      throw new NotFoundException('Structure sanitaire introuvable');
    return structure;
  }

  private async ecrireGeolocalisation(
    manager: EntityManager,
    id: string,
    point: PointGeoDto,
  ): Promise<void> {
    await manager.query(
      'UPDATE structures_sanitaires SET geolocalisation = ST_SetSRID(ST_MakePoint($1, $2), 4326) WHERE id = $3',
      [point.lng, point.lat, id],
    );
  }

  async create(dto: CreateStructureDto): Promise<StructureSanitaire> {
    return this.dataSource.transaction(async (manager) => {
      if (dto.codeMfl) {
        const doublon = await manager.findOne(StructureSanitaire, {
          where: { codeMfl: dto.codeMfl },
        });
        if (doublon) {
          throw new ConflictException(
            `Une structure porte déjà le code MFL "${dto.codeMfl}"`,
          );
        }
      }
      if (dto.localiteId) {
        const localite = await manager.findOne(Localite, {
          where: { id: dto.localiteId },
        });
        if (!localite)
          throw new BadRequestException('Localité de rattachement introuvable');
      }

      const { geolocalisation, ...champs } = dto;
      const structure = manager.create(StructureSanitaire, {
        ...champs,
        localiteId: dto.localiteId ?? null,
        validiteFin: null,
      });
      await manager.save(structure);

      if (geolocalisation)
        await this.ecrireGeolocalisation(
          manager,
          structure.id,
          geolocalisation,
        );

      return manager.findOneOrFail(StructureSanitaire, {
        where: { id: structure.id },
        relations: ['localite'],
      });
    });
  }

  async update(
    id: string,
    dto: UpdateStructureDto,
  ): Promise<StructureSanitaire> {
    return this.dataSource.transaction(async (manager) => {
      const structure = await manager.findOne(StructureSanitaire, {
        where: { id },
      });
      if (!structure)
        throw new NotFoundException('Structure sanitaire introuvable');

      if (dto.codeMfl && dto.codeMfl !== structure.codeMfl) {
        const doublon = await manager.findOne(StructureSanitaire, {
          where: { codeMfl: dto.codeMfl },
        });
        if (doublon && doublon.id !== id) {
          throw new ConflictException(
            `Une structure porte déjà le code MFL "${dto.codeMfl}"`,
          );
        }
      }
      if (dto.localiteId) {
        const localite = await manager.findOne(Localite, {
          where: { id: dto.localiteId },
        });
        if (!localite)
          throw new BadRequestException('Localité de rattachement introuvable');
      }

      const { geolocalisation, ...champs } = dto;
      Object.assign(structure, champs);
      await manager.save(structure);

      if (geolocalisation)
        await this.ecrireGeolocalisation(manager, id, geolocalisation);

      return manager.findOneOrFail(StructureSanitaire, {
        where: { id },
        relations: ['localite'],
      });
    });
  }

  /** Désactivation sans suppression physique : les fiches ASCp y font référence. */
  async desactiver(
    id: string,
    dto: DesactiverLocaliteDto,
  ): Promise<StructureSanitaire> {
    const structure = await this.repo.findOne({ where: { id } });
    if (!structure)
      throw new NotFoundException('Structure sanitaire introuvable');
    structure.validiteFin = dto.validiteFin ?? AUJOURDHUI();
    return this.repo.save(structure);
  }
}
