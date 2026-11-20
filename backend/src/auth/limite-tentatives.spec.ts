import { LimiteTentatives } from './limite-tentatives';

describe('LimiteTentatives', () => {
  const t0 = 1_000_000;

  it("bloque une clé après le nombre d'échecs autorisé, dans la fenêtre", () => {
    const l = new LimiteTentatives();
    for (let i = 0; i < 3; i++) l.echec('compte:a', t0 + i);
    expect(l.bloque('compte:a', 3, t0 + 10)).toBe(true);
    expect(l.bloque('compte:a', 4, t0 + 10)).toBe(false);
    expect(l.bloque('compte:b', 3, t0 + 10)).toBe(false);
  });

  it('oublie les échecs plus anciens que la fenêtre', () => {
    const l = new LimiteTentatives();
    l.echec('compte:a', t0);
    l.echec('compte:a', t0 + 1);
    expect(l.bloque('compte:a', 2, t0 + LimiteTentatives.FENETRE_MS + 5)).toBe(
      false,
    );
  });

  it('remet le compteur à zéro après une connexion réussie', () => {
    const l = new LimiteTentatives();
    l.echec('compte:a', t0);
    l.effacer('compte:a');
    expect(l.bloque('compte:a', 1, t0 + 1)).toBe(false);
  });
});
