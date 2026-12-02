import { ForbiddenException } from '@nestjs/common';
import { JwtAuthGuard, PermisAvecMotDePasseProvisoire } from './jwt-auth.guard';

// Deux gestionnaires de route : l'un ordinaire, l'autre marqué comme permis avec un mot de passe provisoire.
const ordinaire = () => undefined;
const changement = () => undefined;
PermisAvecMotDePasseProvisoire()({}, 'changement', { value: changement });

describe('JwtAuthGuard — mot de passe provisoire', () => {
  beforeAll(() => {
    jest
      .spyOn(
        Object.getPrototypeOf(JwtAuthGuard.prototype) as {
          canActivate: () => unknown;
        },
        'canActivate',
      )
      .mockResolvedValue(true as never);
  });

  const contexte = (handler: () => void, mustChangePassword: boolean) =>
    ({
      getHandler: () => handler,
      switchToHttp: () => ({
        getRequest: () => ({ user: { mustChangePassword } }),
      }),
    }) as never;

  it('refuse toute route ordinaire avec un mot de passe provisoire', async () => {
    await expect(
      new JwtAuthGuard().canActivate(contexte(ordinaire, true)),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('laisse passer la route de changement de mot de passe', async () => {
    await expect(
      new JwtAuthGuard().canActivate(contexte(changement, true)),
    ).resolves.toBe(true);
  });

  it('laisse passer un compte à jour', async () => {
    await expect(
      new JwtAuthGuard().canActivate(contexte(ordinaire, false)),
    ).resolves.toBe(true);
  });
});
