import { describe, expect, it } from 'vitest';
import { feuillesIndicateurs } from '../exportIndicateurs';

describe('export des indicateurs', () => {
  it('fait une feuille par tableau à plat et réunit les valeurs isolées', () => {
    const feuilles = feuillesIndicateurs({
      nouveaux: [{ label: 'Centre', count: 3 }],
      supervision: { reguliers: 4, total: 9, parGeo: [{ label: 'Centre', count: 4, total: 9 }] },
      vide: [],
      formation: { choix: null, parModule: [{ libelle: 'M1', count: 1, total: 2 }] },
    });
    expect(feuilles.map((f) => f.nom)).toEqual(['Valeurs', 'nouveaux', 'supervision.parGeo', 'formation.parModule']);
    expect(feuilles[0].lignes).toEqual([
      { indicateur: 'supervision.reguliers', valeur: 4 },
      { indicateur: 'supervision.total', valeur: 9 },
    ]);
    expect(feuilles[1].lignes).toEqual([{ label: 'Centre', count: 3 }]);
  });

  it('limite le nom d’une feuille à 31 caractères, en gardant la fin du chemin', () => {
    const [f] = feuillesIndicateurs({ activitesPreventives: { parMaladieDetaillee: { parGeoEtNiveau: [{ a: 1 }] } } });
    expect(f.nom.length).toBeLessThanOrEqual(31);
    expect(f.nom.endsWith('parGeoEtNiveau')).toBe(true);
  });
});
