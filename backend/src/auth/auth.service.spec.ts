import { HttpException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';
import { LimiteTentatives } from './limite-tentatives';
import { AucunSecondFacteur, SecondFacteur } from './second-facteur';
import { TypeOperationAudit } from '../audit/entities/audit-log.entity';

describe('AuthService — second facteur et trace des connexions', () => {
  const passwordHash = bcrypt.hashSync('Motdepasse#1', 4);
  const compte = { id: 'u1', email: 'a@x.cm', actif: true, passwordHash };
  const traces: { operation: string; apres: Record<string, unknown> }[] = [];

  const service = (secondFacteur: SecondFacteur) => {
    traces.length = 0;
    return new AuthService(
      {
        findByEmail: () => Promise.resolve(compte),
        enregistrerConnexion: () => Promise.resolve(),
      } as never,
      {
        getPermissionsForUser: () =>
          Promise.resolve({ roleCodes: [], permissionCodes: [] }),
      } as never,
      { sign: () => 'jeton' } as never,
      { t: (cle: string) => cle } as never,
      new LimiteTentatives(),
      secondFacteur,
      {
        insert: (ligne: (typeof traces)[number]) => {
          traces.push(ligne);
          return Promise.resolve();
        },
      } as never,
    );
  };

  const exige: SecondFacteur = {
    requis: () => Promise.resolve(true),
    verifier: (_u, code) => Promise.resolve(code === '424242'),
  };
  const entree = { email: 'a@x.cm', password: 'Motdepasse#1' };

  it('sans solution branchée, la connexion ne demande aucun code et elle est tracée', async () => {
    const r = await service(new AucunSecondFacteur()).login(entree);
    expect(r.access_token).toBe('jeton');
    expect(traces.map((t) => t.operation)).toEqual([
      TypeOperationAudit.CONNEXION,
    ]);
  });

  it('trace un mot de passe incorrect, sans le mot de passe', async () => {
    await expect(
      service(new AucunSecondFacteur()).login({ ...entree, password: 'faux' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(traces[0].operation).toBe(TypeOperationAudit.CONNEXION_ECHEC);
    expect(JSON.stringify(traces)).not.toContain('faux"');
  });

  it('réclame le code puis l’accepte', async () => {
    const s = service(exige);
    await expect(s.login(entree)).rejects.toMatchObject({
      response: { codeErreur: 'MFA_REQUIS' },
    });
    expect(traces).toHaveLength(0);
    await expect(s.login({ ...entree, code: '424242' })).resolves.toMatchObject(
      { access_token: 'jeton' },
    );
  });

  it('bloque après dix codes faux, même avec le bon mot de passe', async () => {
    const s = service(exige);
    for (let i = 0; i < 10; i++)
      await expect(
        s.login({ ...entree, code: '000000' }),
      ).rejects.toMatchObject({ response: { codeErreur: 'MFA_INVALIDE' } });
    await expect(s.login({ ...entree, code: '424242' })).rejects.toBeInstanceOf(
      HttpException,
    );
  });
});
