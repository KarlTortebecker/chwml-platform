import { estCompteInactif } from './compte-inactif';

describe('estCompteInactif', () => {
  const maintenant = new Date('2026-12-01T10:00:00Z');
  const jours = (n: number) => new Date(maintenant.getTime() - n * 86_400_000);

  it('signale un compte actif sans connexion depuis plus de 90 jours', () => {
    expect(
      estCompteInactif(
        { actif: true, derniereConnexion: jours(91), createdAt: jours(400) },
        maintenant,
      ),
    ).toBe(true);
  });

  it('ne signale pas un compte connecté récemment', () => {
    expect(
      estCompteInactif(
        { actif: true, derniereConnexion: jours(10), createdAt: jours(400) },
        maintenant,
      ),
    ).toBe(false);
  });

  it('compte un compte jamais connecté depuis sa création', () => {
    expect(
      estCompteInactif(
        { actif: true, derniereConnexion: null, createdAt: jours(120) },
        maintenant,
      ),
    ).toBe(true);
    expect(
      estCompteInactif(
        { actif: true, derniereConnexion: null, createdAt: jours(30) },
        maintenant,
      ),
    ).toBe(false);
  });

  it('ignore un compte désactivé', () => {
    expect(
      estCompteInactif(
        { actif: false, derniereConnexion: jours(500), createdAt: jours(600) },
        maintenant,
      ),
    ).toBe(false);
  });

  it('tolère la limite exacte de 90 jours', () => {
    expect(
      estCompteInactif(
        { actif: true, derniereConnexion: jours(90), createdAt: jours(400) },
        maintenant,
      ),
    ).toBe(false);
  });
});
