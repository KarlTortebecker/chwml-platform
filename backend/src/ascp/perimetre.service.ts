import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, MoreThan, Repository } from 'typeorm';
import { UserRoleAssignment } from '../acces/entities/user-role-assignment.entity';
import type { AuthenticatedUser } from '../acces/types/authenticated-user.type';
import { Localite } from '../geographie/entities/localite.entity';
import {
  Localisation,
  PerimetreGeo,
  dansPerimetre,
  niveauDeLocalite,
} from './perimetre-geo';

/** Adresse d'une fiche, ou celle d'un DTO de création/modification. */
type AdresseCible = {
  quartierId?: string | null;
  region?: string | null;
  departement?: string | null;
  district?: string | null;
  arrondissement?: string | null;
  aireSante?: string | null;
} | null;

@Injectable()
export class PerimetreService {
  constructor(
    @InjectRepository(UserRoleAssignment)
    private readonly affectationRepo: Repository<UserRoleAssignment>,
    @InjectRepository(Localite)
    private readonly localiteRepo: Repository<Localite>,
  ) {}

  /**
   * Périmètre géographique (§10). Une affectation active sans
   * `perimetreLocaliteId` vaut périmètre national (même règle que
   * l'approbation des demandes) ; sinon on retient les localités des
   * affectations actives. Sans affectation exploitable, aucun accès : le défaut
   * est de refuser, pas de tout montrer.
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
      if (!localite) return [];
      return [
        {
          niveau: niveauDeLocalite(localite.type),
          nom: localite.nom,
          chemin: localite.cheminHierarchique,
        },
      ];
    });
  }

  /** La localisation (adresse d'une fiche ou d'un DTO) est-elle dans le périmètre ? */
  async autorise(
    adresse: AdresseCible | undefined,
    perimetre: PerimetreGeo,
  ): Promise<boolean> {
    if (perimetre === null) return true;
    const localisation: Localisation = {
      quartierId: adresse?.quartierId ?? null,
      adresse,
    };
    if (adresse?.quartierId) {
      const feuille = await this.localiteRepo.findOne({
        where: { id: adresse.quartierId },
        select: { id: true, cheminHierarchique: true },
      });
      localisation.chemin = feuille?.cheminHierarchique ?? null;
    }
    return dansPerimetre(localisation, perimetre);
  }
}
