import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('../../lib/api', () => ({ api }));

import { useGeoStore } from '../geo.store';

const loc = (id: string, nom: string, type: string, parentId: string | null = null) => ({
  id, nom, type, parentId, codeSource: null, cheminHierarchique: null, validiteDebut: null, validiteFin: null,
});

const LOCALITES = [
  loc('r1', 'Centre', 'REGION'),
  loc('r2', 'Extrême-Nord', 'REGION'),
  loc('d1', 'Mfoundi', 'DEPARTEMENT', 'r1'),
  loc('d2', 'Mayo-Sava', 'DEPARTEMENT', 'r2'),
  // Les districts de santé du référentiel dépendent de leur région (shapefile de la DOSTS), pas d'un département.
  loc('di1', 'Biyem-Assi', 'DISTRICT', 'r1'),
  loc('ar1', 'Yaoundé 1', 'ARRONDISSEMENT', 'd1'),
  // Commune adossée à un arrondissement, et commune rattachée directement au département.
  loc('co1', 'Commune de Yaoundé 1', 'COMMUNE', 'ar1'),
  loc('co2', 'Commune de Mayo-Sava', 'COMMUNE', 'd2'),
];

beforeEach(() => {
  useGeoStore.getState().viderCache();
  api.get.mockReset();
  api.get.mockImplementation(async (_url: string, cfg: { params: { type: string; parentId?: string } }) => {
    const { type, parentId } = cfg.params;
    return { data: { data: LOCALITES.filter((l) => l.type === type && (!parentId || l.parentId === parentId)) } };
  });
});

describe('cascade retrouvée par les libellés de la fiche', () => {
  it('retrouve région, département et district, ce dernier sous sa région', async () => {
    const chaine = await useGeoStore.getState().chargerChaineParNoms({
      region: 'Centre', departement: 'Mfoundi', district: 'Biyem-Assi',
    });
    expect(chaine.map((l) => l.id)).toEqual(['r1', 'd1', 'di1']);
  });

  it('retrouve la commune sous son arrondissement', async () => {
    const chaine = await useGeoStore.getState().chargerChaineParNoms({
      region: 'Centre', departement: 'Mfoundi', arrondissement: 'Yaoundé 1', commune: 'Commune de Yaoundé 1',
    });
    expect(chaine.map((l) => l.id)).toEqual(['r1', 'd1', 'ar1', 'co1']);
  });

  it('retrouve une commune qui n\'est pas adossée à un arrondissement, sous son département', async () => {
    const chaine = await useGeoStore.getState().chargerChaineParNoms({
      region: 'Extrême-Nord', departement: 'Mayo-Sava', commune: 'Commune de Mayo-Sava',
    });
    expect(chaine.map((l) => l.id)).toEqual(['r2', 'd2', 'co2']);
  });

  it('ignore les accents, la casse et les tirets', async () => {
    const chaine = await useGeoStore.getState().chargerChaineParNoms({ region: 'extreme nord', departement: 'MAYO SAVA' });
    expect(chaine.map((l) => l.id)).toEqual(['r2', 'd2']);
  });

  it("s'arrête au premier niveau introuvable, sans chercher un département sous une autre région", async () => {
    // « Mayo-Sava » n'est pas dans le Centre : il n'est pas retenu ; le district, lui, dépend de la région.
    const chaine = await useGeoStore.getState().chargerChaineParNoms({
      region: 'Centre', departement: 'Mayo-Sava', district: 'Biyem-Assi',
    });
    expect(chaine.map((l) => l.id)).toEqual(['r1', 'di1']);
  });

  it("ne renvoie rien si la fiche n'a aucune localisation ou si le référentiel est vide", async () => {
    expect(await useGeoStore.getState().chargerChaineParNoms({})).toEqual([]);
    api.get.mockImplementation(async () => ({ data: { data: [] } }));
    useGeoStore.getState().viderCache();
    expect(await useGeoStore.getState().chargerChaineParNoms({ region: 'Centre' })).toEqual([]);
  });
});

describe('sélecteurs hors ligne', () => {
  it("servent la copie locale et la rechargent dès que le serveur répond", async () => {
    const { db } = await import('../../offline/db');
    await db.localites.bulkPut(LOCALITES as never);
    api.get.mockRejectedValueOnce({ isAxiosError: true, message: 'Network Error' });

    await useGeoStore.getState().chargerNiveau('REGION');
    expect(useGeoStore.getState().optionsDe('REGION').map((l) => l.nom)).toEqual(['Centre', 'Extrême-Nord']);

    api.get.mockImplementation(async () => ({ data: { data: [LOCALITES[0]] } }));
    await useGeoStore.getState().chargerNiveau('REGION');
    expect(useGeoStore.getState().optionsDe('REGION').map((l) => l.nom)).toEqual(['Centre']);
  });
});
