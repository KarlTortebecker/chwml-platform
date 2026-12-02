import { CacheCourt } from './cache-court';

describe('CacheCourt', () => {
  afterEach(() => jest.useRealTimers());

  it('partage un seul calcul entre des demandes simultanées', async () => {
    const cache = new CacheCourt<number>(60_000);
    const calcul = jest.fn(
      () => new Promise<number>((ok) => setTimeout(() => ok(42), 10)),
    );
    const r = await Promise.all(
      Array.from({ length: 50 }, () => cache.obtenir('k', calcul)),
    );
    expect(r.every((v) => v === 42)).toBe(true);
    expect(calcul).toHaveBeenCalledTimes(1);
  });

  it('resert la valeur jusqu’à l’expiration, puis recalcule', async () => {
    jest.useFakeTimers();
    const cache = new CacheCourt<number>(1000);
    let n = 0;
    const calcul = () => Promise.resolve(++n);
    expect(await cache.obtenir('k', calcul)).toBe(1);
    jest.advanceTimersByTime(999);
    expect(await cache.obtenir('k', calcul)).toBe(1);
    jest.advanceTimersByTime(2);
    expect(await cache.obtenir('k', calcul)).toBe(2);
  });

  it('distingue les clés', async () => {
    const cache = new CacheCourt<string>(60_000);
    expect(await cache.obtenir('a', () => Promise.resolve('A'))).toBe('A');
    expect(await cache.obtenir('b', () => Promise.resolve('B'))).toBe('B');
  });

  it('ne garde pas un échec', async () => {
    const cache = new CacheCourt<number>(60_000);
    await expect(
      cache.obtenir('k', () => Promise.reject(new Error('base coupée'))),
    ).rejects.toThrow('base coupée');
    expect(await cache.obtenir('k', () => Promise.resolve(7))).toBe(7);
  });

  it('reste borné', async () => {
    const cache = new CacheCourt<number>(60_000, 3);
    for (let i = 0; i < 10; i++)
      await cache.obtenir(`k${i}`, () => Promise.resolve(i));
    const calcul = jest.fn(() => Promise.resolve(0));
    await cache.obtenir('k0', calcul);
    expect(calcul).toHaveBeenCalledTimes(1); // la plus ancienne a été évincée
  });
});
