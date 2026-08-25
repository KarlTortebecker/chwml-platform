import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, MoreThanOrEqual, LessThanOrEqual, Between } from 'typeorm';
import { AuditLog } from './entities/audit-log.entity';
import { QueryAuditDto } from './dto/query-audit.dto';

@Injectable()
export class AuditService {
  constructor(
    @InjectRepository(AuditLog)
    private readonly repo: Repository<AuditLog>,
  ) {}

  async rechercher(query: QueryAuditDto) {
    const {
      entite,
      entiteId,
      utilisateurId,
      operation,
      dateDebut,
      dateFin,
      page,
      limit,
    } = query;

    const where: Record<string, unknown> = {};
    if (entite) where.entite = entite;
    if (entiteId) where.entiteId = entiteId;
    if (utilisateurId) where.utilisateurId = utilisateurId;
    if (operation) where.operation = operation;
    if (dateDebut && dateFin)
      where.horodatage = Between(new Date(dateDebut), new Date(dateFin));
    else if (dateDebut) where.horodatage = MoreThanOrEqual(new Date(dateDebut));
    else if (dateFin) where.horodatage = LessThanOrEqual(new Date(dateFin));

    const [data, total] = await this.repo.findAndCount({
      where,
      order: { horodatage: 'DESC' },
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
}
