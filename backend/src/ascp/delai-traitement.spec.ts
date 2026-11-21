import { dateLimiteTraitement } from './delai-traitement';

describe('dateLimiteTraitement', () => {
  it('remonte de dix jours ouvrables en sautant les week-ends', () => {
    // Mercredi 25 novembre 2026 → 10 jours ouvrables avant = mercredi 11 novembre
    const limite = dateLimiteTraitement(new Date('2026-11-25T10:00:00Z'));
    expect(limite.toISOString().slice(0, 10)).toBe('2026-11-11');
  });

  it("part d'un lundi", () => {
    // Lundi 23 novembre 2026 → lundi 9 novembre
    const limite = dateLimiteTraitement(new Date('2026-11-23T08:00:00Z'));
    expect(limite.toISOString().slice(0, 10)).toBe('2026-11-09');
  });

  it("part d'un dimanche : le dimanche ne compte pas", () => {
    // Dimanche 22 novembre → 10 jours ouvrables avant = lundi 9 novembre
    const limite = dateLimiteTraitement(new Date('2026-11-22T08:00:00Z'));
    expect(limite.toISOString().slice(0, 10)).toBe('2026-11-09');
  });

  it('accepte un autre nombre de jours', () => {
    const limite = dateLimiteTraitement(new Date('2026-11-23T08:00:00Z'), 1);
    expect(limite.toISOString().slice(0, 10)).toBe('2026-11-20');
  });
});
