import { ResultatFormation } from './formation.entity';
import { formationAcquise, normaliserEmail } from './formation.regles';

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
    expect(
      formationAcquise([{ resultat: ResultatFormation.NON_VALIDEE }]),
    ).toBe(false);
  });

  it('accepte une formation validée, même après une tentative non validée', () => {
    expect(
      formationAcquise([
        { resultat: ResultatFormation.NON_VALIDEE },
        { resultat: ResultatFormation.VALIDEE },
      ]),
    ).toBe(true);
  });

  it('accepte une dérogation motivée inscrite au journal', () => {
    expect(formationAcquise([{ resultat: ResultatFormation.DEROGATION }])).toBe(
      true,
    );
  });
});
