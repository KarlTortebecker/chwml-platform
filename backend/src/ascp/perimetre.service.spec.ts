import { Repository } from 'typeorm';
import { Localite, TypeLocalite } from '../geographie/entities/localite.entity';
import { UserRoleAssignment } from '../acces/entities/user-role-assignment.entity';
import type { AuthenticatedUser } from '../acces/types/authenticated-user.type';
import { PerimetreService } from './perimetre.service';

const utilisateur = { id: 'u1' } as AuthenticatedUser;

function service(
  affectations: Partial<UserRoleAssignment>[],
  localites: Record<string, string> = {},
) {
  const affectationRepo = { find: jest.fn().mockResolvedValue(affectations) };
  const localiteRepo = {
    findOne: jest.fn(({ where }: { where: { id: string } }) =>
      Promise.resolve(
        localites[where.id]
          ? { id: where.id, cheminHierarchique: localites[where.id] }
          : null,
      ),
    ),
  };
  return {
    affectationRepo,
    localiteRepo,
    service: new PerimetreService(
      affectationRepo as unknown as Repository<UserRoleAssignment>,
      localiteRepo as unknown as Repository<Localite>,
    ),
  };
}

const affectation = (
  type: TypeLocalite | null,
  nom = 'X',
  chemin = 'C',
): Partial<UserRoleAssignment> =>
  type
    ? {
        perimetreLocaliteId: 'loc',
        perimetreLocalite: { type, nom, cheminHierarchique: chemin } as never,
      }
    : { perimetreLocaliteId: null, perimetreLocalite: null };

describe('PerimetreService', () => {
  describe('de', () => {
    it('laisse tout passer sans utilisateur (appel interne)', async () => {
      const { service: s, affectationRepo } = service([]);
      expect(await s.de(undefined)).toBeNull();
      expect(affectationRepo.find).not.toHaveBeenCalled();
    });

    it("périmètre national dès qu'une affectation active n'est pas bornée", async () => {
      const { service: s } = service([
        affectation(TypeLocalite.REGION, 'Centre'),
        affectation(null),
      ]);
      expect(await s.de(utilisateur)).toBeNull();
    });

    it('retient niveau, nom et chemin de chaque localité, quartier compris', async () => {
      const { service: s } = service([
        affectation(TypeLocalite.REGION, 'Centre', 'R1'),
        affectation(TypeLocalite.QUARTIER, 'Nsam', 'R1.D1.AR1.Q1'),
      ]);
      expect(await s.de(utilisateur)).toEqual([
        { niveau: 'region', nom: 'Centre', chemin: 'R1' },
        { niveau: undefined, nom: 'Nsam', chemin: 'R1.D1.AR1.Q1' },
      ]);
    });

    it('refuse par défaut sans affectation', async () => {
      expect(await service([]).service.de(utilisateur)).toEqual([]);
    });

    it("ne lit que les affectations actives de l'utilisateur", async () => {
      const { service: s, affectationRepo } = service([
        affectation(TypeLocalite.REGION, 'Ouest'),
      ]);
      await s.de(utilisateur);
      const where = (
        affectationRepo.find.mock.calls[0] as [{ where: { userId: string }[] }]
      )[0].where;
      expect(where).toHaveLength(2);
      expect(where.every((w) => w.userId === 'u1')).toBe(true);
    });
  });

  describe('autorise', () => {
    const centre = [{ niveau: 'region' as const, nom: 'Centre', chemin: 'R1' }];

    it('national : autorisé sans même consulter la base', async () => {
      const { service: s, localiteRepo } = service([]);
      expect(await s.autorise({ quartierId: 'q' }, null)).toBe(true);
      expect(localiteRepo.findOne).not.toHaveBeenCalled();
    });

    it('rattache la fiche par le chemin de sa localité', async () => {
      const { service: s } = service([], { q1: 'R1.D1', q2: 'R2.D9' });
      expect(await s.autorise({ quartierId: 'q1' }, centre)).toBe(true);
      expect(
        await s.autorise({ quartierId: 'q2', region: 'Centre' }, centre),
      ).toBe(false);
    });

    it("se rabat sur les libellés quand la fiche n'a pas de localité", async () => {
      const { service: s } = service([]);
      expect(await s.autorise({ region: 'Centre' }, centre)).toBe(true);
      expect(await s.autorise({ region: 'Ouest' }, centre)).toBe(false);
      expect(await s.autorise(null, centre)).toBe(false);
    });

    it('une localité inconnue est refusée', async () => {
      const { service: s } = service([]);
      expect(
        await s.autorise({ quartierId: 'fantome', region: 'Centre' }, centre),
      ).toBe(false);
    });
  });
});
