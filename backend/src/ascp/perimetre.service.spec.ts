import { Repository } from 'typeorm';
import { TypeLocalite } from '../geographie/entities/localite.entity';
import { UserRoleAssignment } from '../acces/entities/user-role-assignment.entity';
import type { AuthenticatedUser } from '../acces/types/authenticated-user.type';
import { PerimetreService } from './perimetre.service';

const utilisateur = { id: 'u1' } as AuthenticatedUser;

function service(affectations: Partial<UserRoleAssignment>[]) {
  const repo = { find: jest.fn().mockResolvedValue(affectations) };
  return {
    repo,
    service: new PerimetreService(repo as unknown as Repository<UserRoleAssignment>),
  };
}

const affectation = (type: TypeLocalite | null, nom = 'X'): Partial<UserRoleAssignment> =>
  type
    ? { perimetreLocaliteId: 'loc', perimetreLocalite: { type, nom } as never }
    : { perimetreLocaliteId: null, perimetreLocalite: null };

describe('PerimetreService', () => {
  it("laisse tout passer quand il n'y a pas d'utilisateur (appel interne)", async () => {
    const { service: s, repo } = service([]);
    expect(await s.de(undefined)).toBeNull();
    expect(repo.find).not.toHaveBeenCalled();
  });

  it('périmètre national dès qu\'une affectation active n\'est pas bornée', async () => {
    const { service: s } = service([affectation(TypeLocalite.REGION, 'Centre'), affectation(null)]);
    expect(await s.de(utilisateur)).toBeNull();
  });

  it('un point focal régional est borné à sa région, un ECD à son district', async () => {
    const { service: s } = service([
      affectation(TypeLocalite.REGION, 'Centre'),
      affectation(TypeLocalite.DISTRICT, 'Biyem-Assi'),
    ]);
    expect(await s.de(utilisateur)).toEqual([
      { niveau: 'region', nom: 'Centre' },
      { niveau: 'district', nom: 'Biyem-Assi' },
    ]);
  });

  it('refuse par défaut : aucune affectation, ou un périmètre qu\'on ne sait pas exprimer (quartier)', async () => {
    expect(await service([]).service.de(utilisateur)).toEqual([]);
    expect(await service([affectation(TypeLocalite.QUARTIER, 'Nsam')]).service.de(utilisateur)).toEqual([]);
  });

  it("ne lit que les affectations actives de l'utilisateur", async () => {
    const { service: s, repo } = service([affectation(TypeLocalite.REGION, 'Ouest')]);
    await s.de(utilisateur);
    const where = repo.find.mock.calls[0][0].where as { userId: string }[];
    expect(where).toHaveLength(2);
    expect(where.every((w) => w.userId === 'u1')).toBe(true);
  });
});
