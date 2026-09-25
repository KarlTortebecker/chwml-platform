import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, MoreThan, Repository } from 'typeorm';
import { UserRoleAssignment } from '../acces/entities/user-role-assignment.entity';
import type { AuthenticatedUser } from '../acces/types/authenticated-user.type';
import { PerimetreGeo, niveauDeLocalite } from './perimetre-geo';

@Injectable()
export class PerimetreService {
  constructor(
    @InjectRepository(UserRoleAssignment)
    private readonly affectationRepo: Repository<UserRoleAssignment>,
  ) {}

  /**
   * Périmètre géographique de lecture (§10). Une affectation active sans
   * `perimetreLocaliteId` vaut périmètre national (même règle que
   * l'approbation des demandes) ; sinon on retient les niveaux/noms des
   * localités des affectations actives. Sans affectation exploitable, aucun
   * accès : le défaut est de refuser, pas de tout montrer.
   */
  async de(utilisateur?: AuthenticatedUser): Promise<PerimetreGeo> {
    if (!utilisateur) return null;
    const aujourdhui = new Date().toISOString().slice(0, 10);
    const affectations = await this.affectationRepo.find({
      where: [
        { userId: utilisateur.id, dateFin: IsNull() },
        { userId: utilisateur.id, dateFin: MoreThan(aujourdhui) },
      ],
      relations: { perimetreLocalite: true },
    });
    if (affectations.some((a) => a.perimetreLocaliteId == null)) return null;
    return affectations.flatMap((a) => {
      const localite = a.perimetreLocalite;
      const niveau = localite ? niveauDeLocalite(localite.type) : undefined;
      return niveau && localite ? [{ niveau, nom: localite.nom }] : [];
    });
  }
}
