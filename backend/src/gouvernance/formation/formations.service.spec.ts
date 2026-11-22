import { BadRequestException } from '@nestjs/common';
import { FormationsService } from './formations.service';
import { ResultatFormation } from './formation.entity';

/** Contrôle de POS-07 à la création d'un compte : pas de compte sans formation validée, sauf dérogation motivée. */
describe('FormationsService.controlerAvantCreation', () => {
  const i18n = { t: (cle: string) => cle } as never;
  const service = (
    lignes: { resultat: ResultatFormation; createdAt: Date }[],
  ) => {
    const find = jest.fn().mockResolvedValue(lignes);
    return {
      s: new FormationsService({ find } as never, i18n),
      find,
    };
  };

  it('laisse passer quand une formation validée est au journal, sans dérogation', async () => {
    const { s, find } = service([
      { resultat: ResultatFormation.VALIDEE, createdAt: new Date() },
    ]);
    await expect(s.controlerAvantCreation('Agent@Exemple.CM')).resolves.toBe(
      false,
    );
    // l'adresse est cherchée en minuscules
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({ where: { email: 'agent@exemple.cm' } }),
    );
  });

  it('refuse sans formation ni justification', async () => {
    const { s } = service([]);
    await expect(s.controlerAvantCreation('a@b.cm')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(s.controlerAvantCreation('a@b.cm', '   ')).rejects.toThrow(
      'gouvernance.formationRequise',
    );
  });

  it('refuse une justification trop courte', async () => {
    const { s } = service([
      { resultat: ResultatFormation.NON_VALIDEE, createdAt: new Date() },
    ]);
    await expect(s.controlerAvantCreation('a@b.cm', 'urgent')).rejects.toThrow(
      'gouvernance.derogationTropCourte',
    );
  });

  it('accepte une dérogation motivée et signale qu’il faut la consigner', async () => {
    const { s } = service([]);
    await expect(
      s.controlerAvantCreation(
        'a@b.cm',
        'Prise de fonction urgente, formation prévue la semaine suivante',
      ),
    ).resolves.toBe(true);
  });
});
