import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ModuleFormation } from './entities/module-formation.entity';

@Injectable()
export class ReferentielsService {
  constructor(
    @InjectRepository(ModuleFormation)
    private readonly moduleFormationRepo: Repository<ModuleFormation>,
  ) {}

  findModulesFormation(): Promise<ModuleFormation[]> {
    return this.moduleFormationRepo.find({ order: { libelle: 'ASC' } });
  }
}
