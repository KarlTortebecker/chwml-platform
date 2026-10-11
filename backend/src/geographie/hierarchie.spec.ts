import { TypeLocalite } from './entities/localite.entity';
import { niveauDe, parentAcceptable, parentsAttendus } from './hierarchie';

describe('hiérarchie du référentiel géographique', () => {
  it('une commune se rattache à un arrondissement ou, à défaut, à un département', () => {
    expect(
      parentAcceptable(TypeLocalite.COMMUNE, TypeLocalite.ARRONDISSEMENT),
    ).toBe(true);
    expect(
      parentAcceptable(TypeLocalite.COMMUNE, TypeLocalite.DEPARTEMENT),
    ).toBe(true);
    expect(parentAcceptable(TypeLocalite.COMMUNE, TypeLocalite.REGION)).toBe(
      false,
    );
    expect(parentAcceptable(TypeLocalite.COMMUNE, TypeLocalite.DISTRICT)).toBe(
      false,
    );
    expect(parentsAttendus(TypeLocalite.COMMUNE)).toBe(
      'ARRONDISSEMENT ou DEPARTEMENT',
    );
  });

  it('un quartier peut dépendre d’une commune', () => {
    expect(parentAcceptable(TypeLocalite.QUARTIER, TypeLocalite.COMMUNE)).toBe(
      true,
    );
  });

  it('le niveau d’une commune la place après son parent le plus profond', () => {
    expect(niveauDe(TypeLocalite.COMMUNE)).toBe(
      niveauDe(TypeLocalite.ARRONDISSEMENT) + 1,
    );
    expect(niveauDe(TypeLocalite.QUARTIER)).toBeGreaterThan(
      niveauDe(TypeLocalite.COMMUNE),
    );
  });

  it('les deux pyramides restent distinctes : une aire de santé ne dépend que d’un district', () => {
    expect(
      parentAcceptable(TypeLocalite.AIRE_DE_SANTE, TypeLocalite.DISTRICT),
    ).toBe(true);
    expect(
      parentAcceptable(TypeLocalite.AIRE_DE_SANTE, TypeLocalite.COMMUNE),
    ).toBe(false);
    expect(parentAcceptable(TypeLocalite.DISTRICT, TypeLocalite.REGION)).toBe(
      true,
    );
  });
});
