import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ModuleFormation } from './entities/module-formation.entity';
import { Ressource, CategorieRessource } from './entities/ressource.entity';

@Injectable()
export class ReferentielsService {
  constructor(
    @InjectRepository(ModuleFormation)
    private readonly moduleFormationRepo: Repository<ModuleFormation>,
    @InjectRepository(Ressource)
    private readonly ressourceRepo: Repository<Ressource>,
  ) {}

  findModulesFormation(): Promise<ModuleFormation[]> {
    return this.moduleFormationRepo.find({ order: { libelle: 'ASC' } });
  }

  /**
   * Catalogue des équipements (§9 champ 48) et des intrants/médicaments de
   * base (§9 champ 49). Trié par nom : les listes du cahier des charges sont
   * longues (32 équipements) et sont présentées en cases à cocher.
   */
  findRessources(categorie?: CategorieRessource): Promise<Ressource[]> {
    return this.ressourceRepo.find({
      where: categorie ? { categorie } : {},
      order: { nom: 'ASC' },
    });
  }
}
