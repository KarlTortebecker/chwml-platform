import { ResultatFormation } from './formation.entity';
import { formationAcquise, normaliserEmail } from './formation.regles';

const ligne = (resultat: ResultatFormation, jour: number) => ({
  resultat,
  createdAt: new Date(2026, 10, jour),
});

describe('journal de formation (POS-07)', () => {
  it('normalise les adresses e-mail', () => {
    expect(normaliserEmail('  Agent.Aire@Exemple.CM ')).toBe(
      'agent.aire@exemple.cm',
    );
  });

  it('refuse la création du compte sans aucune ligne au journal', () => {
    expect(formationAcquise([])).toBe(false);
  });

  it('refuse si la seule formation enregistrée n’est pas validée', () => {
    expect(formationAcquise([ligne(ResultatFormation.NON_VALIDEE, 1)])).toBe(
      false,
    );
  });

  it('accepte une formation validée après une tentative non validée', () => {
    expect(
      formationAcquise([
        ligne(ResultatFormation.NON_VALIDEE, 1),
        ligne(ResultatFormation.VALIDEE, 2),
      ]),
    ).toBe(true);
  });

  it('une ligne non validée enregistrée ensuite annule une validation saisie par erreur', () => {
    expect(
      formationAcquise([
        ligne(ResultatFormation.VALIDEE, 1),
        ligne(ResultatFormation.NON_VALIDEE, 2),
      ]),
    ).toBe(false);
  });

  it('l’ordre du tableau n’a pas d’importance : la date d’enregistrement décide', () => {
    expect(
      formationAcquise([
        ligne(ResultatFormation.VALIDEE, 5),
        ligne(ResultatFormation.NON_VALIDEE, 2),
      ]),
    ).toBe(true);
  });

  it('accepte une dérogation motivée inscrite au journal', () => {
    expect(formationAcquise([ligne(ResultatFormation.DEROGATION, 1)])).toBe(
      true,
    );
  });
});
