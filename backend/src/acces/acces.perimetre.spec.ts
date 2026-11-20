import { BadRequestException } from '@nestjs/common';
import { AccesService } from './acces.service';
import { TypePerimetre } from './entities/role.entity';
import { TypeLocalite } from '../geographie/entities/localite.entity';

/** Un rôle borné à un territoire ne s'affecte jamais sans périmètre : sans lui, l'accès serait national. */
function service(
  typePerimetre: TypePerimetre,
  typeLocalite: TypeLocalite | null,
) {
  const enregistrees: unknown[] = [];
  const roleRepo = {
    findOne: jest.fn().mockResolvedValue({ id: 'r1', typePerimetre }),
  };
  const assignmentRepo = {
    findOne: jest.fn().mockResolvedValue(null),
    create: jest.fn((x: unknown) => x),
    save: jest.fn((x: unknown) => {
      enregistrees.push(x);
      return Promise.resolve(x);
    }),
  };
  const localiteRepo = {
    findOne: jest
      .fn()
      .mockResolvedValue(
        typeLocalite ? { id: 'l1', type: typeLocalite } : null,
      ),
  };
  const i18n = { t: (cle: string) => cle };
  const s = new AccesService(
    roleRepo as never,
    {} as never,
    {} as never,
    {} as never,
    assignmentRepo as never,
    localiteRepo as never,
    i18n as never,
    {} as never,
  );
  return { s, enregistrees };
}

describe('AccesService.assignerRole : périmètre', () => {
  it.each([
    TypePerimetre.REGION,
    TypePerimetre.DISTRICT,
    TypePerimetre.AIRE_SANTE,
    TypePerimetre.FOSA,
  ])('refuse un rôle %s sans périmètre', async (type) => {
    const { s, enregistrees } = service(type, TypeLocalite.DISTRICT);
    await expect(
      s.assignerRole({ userId: 'u1', roleId: 'r1' }),
    ).rejects.toThrow(BadRequestException);
    expect(enregistrees).toHaveLength(0);
  });

  it('refuse un périmètre dont le type ne correspond pas au rôle', async () => {
    const { s } = service(TypePerimetre.DISTRICT, TypeLocalite.REGION);
    await expect(
      s.assignerRole({ userId: 'u1', roleId: 'r1', perimetreLocaliteId: 'l1' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('refuse un périmètre inexistant', async () => {
    const { s } = service(TypePerimetre.AIRE_SANTE, null);
    await expect(
      s.assignerRole({
        userId: 'u1',
        roleId: 'r1',
        perimetreLocaliteId: 'inconnu',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('accepte un périmètre du bon type', async () => {
    const { s, enregistrees } = service(
      TypePerimetre.DISTRICT,
      TypeLocalite.DISTRICT,
    );
    await s.assignerRole({
      userId: 'u1',
      roleId: 'r1',
      perimetreLocaliteId: 'l1',
    });
    expect(enregistrees).toHaveLength(1);
  });

  it.each([TypePerimetre.NATIONAL, TypePerimetre.CONFIGURABLE])(
    'accepte un rôle %s sans périmètre',
    async (type) => {
      const { s, enregistrees } = service(type, null);
      await s.assignerRole({ userId: 'u1', roleId: 'r1' });
      expect(enregistrees).toHaveLength(1);
    },
  );
});
