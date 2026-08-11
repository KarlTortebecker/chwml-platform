import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike } from 'typeorm';
import { Agent } from './entities/agent.entity';
import { CreateAgentDto } from './dto/create-agent.dto';
import { QueryAgentDto } from './dto/query-agent.dto';

@Injectable()
export class AgentsService {
  constructor(
    @InjectRepository(Agent)
    private readonly repo: Repository<Agent>,
  ) {}

  async create(dto: CreateAgentDto, agentSaisieId: string): Promise<Agent> {
    if (dto.codeAscpNational) {
      const exists = await this.repo.findOne({ where: { codeAscpNational: dto.codeAscpNational } });
      if (exists) throw new ConflictException('Code ASCp national déjà enregistré');
    }
    const agent = this.repo.create({ ...dto, agentSaisie: agentSaisieId });
    return this.repo.save(agent);
  }

  async findAll(query: QueryAgentDto) {
    const { search, region, departement, arrondissement, aireDeService, statut, page, limit } = query;
    const where: any[] = [];

    const base: Record<string, any> = {};
    if (region) base.region = region;
    if (departement) base.departement = departement;
    if (arrondissement) base.arrondissement = arrondissement;
    if (aireDeService) base.aireDeService = aireDeService;
    if (statut) base.statutActivite = statut;

    if (search) {
      where.push({ ...base, nom: ILike(`%${search}%`) });
      where.push({ ...base, prenom: ILike(`%${search}%`) });
      where.push({ ...base, codeAscpNational: ILike(`%${search}%`) });
    } else {
      where.push(base);
    }

    const [data, total] = await this.repo.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      skip: ((page ?? 1) - 1) * (limit ?? 20),
      take: limit ?? 20,
    });

    return { data, total, page: page ?? 1, limit: limit ?? 20, pages: Math.ceil(total / (limit ?? 20)) };
  }

  async findOne(id: string): Promise<Agent> {
    const agent = await this.repo.findOne({ where: { id } });
    if (!agent) throw new NotFoundException('Agent ASCp introuvable');
    return agent;
  }

  async update(id: string, dto: Partial<CreateAgentDto>, agentValidationId: string): Promise<Agent> {
    const agent = await this.findOne(id);
    Object.assign(agent, dto, { agentValidation: agentValidationId });
    return this.repo.save(agent);
  }

  async stats() {
    const total = await this.repo.count();
    const actifs = await this.repo.count({ where: { statutActivite: 'ACTIF' as any } });
    const parRegion = await this.repo
      .createQueryBuilder('a')
      .select('a.region', 'region')
      .addSelect('COUNT(*)', 'count')
      .groupBy('a.region')
      .orderBy('count', 'DESC')
      .getRawMany();
    return { total, actifs, inactifs: total - actifs, parRegion };
  }
}
