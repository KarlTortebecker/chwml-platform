import { describe, expect, it } from 'vitest';
import type { FicheLocale } from '../db';
import { ageDe, correspond, interroger, trier } from '../queryLocal';

const AUJOURDHUI = new Date('2026-09-20T12:00:00');

const fiche = (id: string, extra: Partial<FicheLocale> = {}): FicheLocale => ({
  id,
  nomComplet: id,
  statutFonctionnel: 'ACTIF',
  valide: false,
  createdAt: '2026-01-15T10:00:00.000Z',
  adresse: {},
  ...extra,
});

const lot: FicheLocale[] = [
  fiche('Abena', { sexe: 'FEMININ', dateNaissance: '1995-03-10', adresse: { region: 'Centre', departement: 'Mfoundi' }, valide: true }),
  fiche('Bikoe', { sexe: 'MASCULIN', dateNaissance: '1980-11-30', adresse: { region: 'Centre', departement: 'Nyong-et-So\'o' } }),
  fiche('Cissé', { sexe: 'FEMININ', dateNaissance: '1975-01-01', adresse: { region: 'Littoral', departement: 'Wouri' }, statutFonctionnel: 'INACTIF' }),
  fiche('Diop', { sexe: 'MASCULIN', adresse: { region: 'Ouest' } }), // pas de date de naissance
  fiche('Eto', { sexe: 'FEMININ', dateNaissance: '2000-09-20', adresse: { region: 'Centre', departement: 'Mfoundi' }, fusionneVersId: 'Abena' }),
];

const noms = (fs: FicheLocale[]) => fs.map((f) => f.id);
const filtrer = (filtres: Parameters<typeof correspond>[1]) => noms(lot.filter((f) => correspond(f, filtres, AUJOURDHUI)));

describe('ageDe', () => {
  it("compte les années révolues, anniversaire du jour compris", () => {
    expect(ageDe(fiche('a', { dateNaissance: '2000-09-20' }), AUJOURDHUI)).toBe(26);
    expect(ageDe(fiche('a', { dateNaissance: '2000-09-21' }), AUJOURDHUI)).toBe(25);
  });
  it('rend null pour une date absente ou masquée', () => {
    expect(ageDe(fiche('a'), AUJOURDHUI)).toBeNull();
    expect(ageDe(fiche('a', { dateNaissance: '••••••' }), AUJOURDHUI)).toBeNull();
  });
});

describe('filtres combinés', () => {
  it('exclut les fiches absorbées par une fusion', () => {
    expect(filtrer({})).not.toContain('Eto');
  });

  it('ET entre critères, OU entre les valeurs d\'un critère', () => {
    expect(filtrer({ region: ['Centre', 'Littoral'] })).toEqual(['Abena', 'Bikoe', 'Cissé']);
    expect(filtrer({ region: ['Centre', 'Littoral'], sexe: ['FEMININ'] })).toEqual(['Abena', 'Cissé']);
    expect(filtrer({ region: ['Centre'], sexe: ['FEMININ'], departement: ['Mfoundi'] })).toEqual(['Abena']);
  });

  it('filtre par tranche d\'âge et exclut les âges inconnus', () => {
    expect(filtrer({ ageMin: 25, ageMax: 44 })).toEqual(['Abena']); // 31 ans
    expect(filtrer({ ageMin: 45 })).toEqual(['Bikoe', 'Cissé']);
    expect(filtrer({ ageMax: 100 })).not.toContain('Diop');
  });

  it('recherche insensible à la casse sur nom, prénom et code', () => {
    expect(filtrer({ search: 'ABE' })).toEqual(['Abena']);
    const a = fiche('x', { nomComplet: 'Nkolo', prenom: 'Léa', codeAscp: 'ASCP-2026-000042' });
    expect(correspond(a, { search: 'léa' })).toBe(true);
    expect(correspond(a, { search: '000042' })).toBe(true);
  });

  it('filtre par statut, fiche validée, catégorie et contrat', () => {
    expect(filtrer({ statut: ['INACTIF'] })).toEqual(['Cissé']);
    expect(filtrer({ valide: true })).toEqual(['Abena']);

    const avecCategorie = fiche('C1', { categories: [{ type: 'ACCRA' }], contrats: [{ contractualise: true, typeContrat: 'PERMANENT' }] });
    expect(correspond(avecCategorie, { categorie: ['ACCRA', 'APS'] })).toBe(true);
    expect(correspond(avecCategorie, { categorie: ['APS'] })).toBe(false);
    expect(correspond(avecCategorie, { contractualise: true })).toBe(true);
    expect(correspond(avecCategorie, { contractualise: false })).toBe(false);
    expect(correspond(avecCategorie, { typeContrat: ['TEMPORAIRE'] })).toBe(false);
    expect(correspond(fiche('C2'), { contractualise: false })).toBe(true);
  });

  it("filtre par période d'enregistrement, bornes incluses", () => {
    const f = fiche('d', { createdAt: '2026-03-31T23:00:00.000Z' });
    expect(correspond(f, { createdFrom: '2026-03-31', createdTo: '2026-03-31' })).toBe(true);
    expect(correspond(f, { createdFrom: '2026-04-01' })).toBe(false);
  });
});

describe('tri multi-niveaux', () => {
  it('trie par région puis département, valeurs absentes en fin de liste', () => {
    const tri = trier(lot.filter((f) => !f.fusionneVersId), [
      { cle: 'region', ordre: 'ASC' },
      { cle: 'departement', ordre: 'ASC' },
    ]);
    expect(noms(tri)).toEqual(['Abena', 'Bikoe', 'Cissé', 'Diop']);
  });

  it('un tri décroissant laisse toujours les valeurs absentes en dernier', () => {
    const tri = trier(lot.filter((f) => !f.fusionneVersId), [{ cle: 'age', ordre: 'ASC' }]);
    // Âge croissant = plus jeunes d'abord ; Diop (âge inconnu) reste dernier.
    expect(noms(tri)).toEqual(['Abena', 'Bikoe', 'Cissé', 'Diop']);
    const desc = trier(lot.filter((f) => !f.fusionneVersId), [{ cle: 'age', ordre: 'DESC' }]);
    expect(noms(desc)).toEqual(['Cissé', 'Bikoe', 'Abena', 'Diop']);
  });

  it('départage les ex æquo par le second niveau', () => {
    const tri = trier(lot.filter((f) => !f.fusionneVersId), [
      { cle: 'sexe', ordre: 'ASC' },
      { cle: 'nomComplet', ordre: 'DESC' },
    ]);
    expect(noms(tri)).toEqual(['Cissé', 'Abena', 'Diop', 'Bikoe']);
  });

  it('par défaut : les plus récemment enregistrées d\'abord', () => {
    const recentes = [fiche('vieille', { createdAt: '2025-01-01T00:00:00Z' }), fiche('neuve', { createdAt: '2026-06-01T00:00:00Z' })];
    expect(noms(trier(recentes, []))).toEqual(['neuve', 'vieille']);
  });
});

describe('interroger (pagination)', () => {
  it('renvoie le total filtré et la page demandée', () => {
    const beaucoup = Array.from({ length: 45 }, (_, i) => fiche(`f${String(i).padStart(2, '0')}`, { adresse: { region: 'Centre' } }));
    const r = interroger(beaucoup, { filtres: { region: ['Centre'] }, tri: [{ cle: 'nomComplet', ordre: 'ASC' }] }, 3, 20, AUJOURDHUI);
    expect(r).toMatchObject({ total: 45, page: 3, limit: 20, pages: 3 });
    expect(noms(r.data)).toEqual(['f40', 'f41', 'f42', 'f43', 'f44']);
  });
});
