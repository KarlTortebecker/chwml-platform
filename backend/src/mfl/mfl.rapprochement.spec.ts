import { TypeLocalite } from '../geographie/entities/localite.entity';
import {
  IndexReferentiel,
  LocaliteRef,
  normaliser,
  rapprocherHierarchie,
} from './mfl.rapprochement';

const loc = (
  id: string,
  nom: string,
  type: TypeLocalite,
  parentId: string | null = null,
): LocaliteRef => ({
  id,
  nom,
  type,
  parentId,
});

const referentiel = new IndexReferentiel([
  loc('r1', 'Centre', TypeLocalite.REGION),
  loc('r2', 'Littoral', TypeLocalite.REGION),
  loc('d1', 'Biyem-Assi', TypeLocalite.DISTRICT, 'r1'),
  loc('d2', 'Nylon', TypeLocalite.DISTRICT, 'r2'),
  // Deux districts du même nom dans deux régions : la région départage.
  loc('d3', 'Bafia', TypeLocalite.DISTRICT, 'r1'),
  loc('d4', 'Bafia', TypeLocalite.DISTRICT, 'r2'),
  loc('a1', 'Biyem-Assi Urbain', TypeLocalite.AIRE_DE_SANTE, 'd1'),
  loc('a2', 'Mbankomo', TypeLocalite.AIRE_DE_SANTE, 'd1'),
  loc('a3', 'Mbankomo', TypeLocalite.AIRE_DE_SANTE, 'd1'),
]);

const chaine = (
  district: string | null,
  aire: string | null,
  region: string | null = 'Centre',
) => ({
  region,
  departement: null,
  district,
  commune: null,
  aire,
});

describe('normalisation des noms', () => {
  it('ignore accents, casse, tirets et mots de structure', () => {
    expect(normaliser('District de santé de Biyem-Assi')).toBe('biyem assi');
    expect(normaliser('BIYEM ASSI')).toBe('biyem assi');
    expect(normaliser("Aire de santé d'Éfoulan")).toBe('efoulan');
    expect(normaliser('Extrême-Nord')).toBe('extreme nord');
    expect(normaliser(null)).toBe('');
  });
});

describe('rapprochement d’une FOSA avec notre référentiel', () => {
  it('retrouve l’aire de santé sous son district', () => {
    expect(
      referentiel.rapprocher(
        chaine('District de santé de Biyem-Assi', 'Biyem-Assi Urbain'),
        true,
      ),
    ).toEqual({
      localiteId: 'a1',
      niveau: 'AIRE_DE_SANTE',
      raison: null,
    });
  });

  it('retombe sur le district quand l’aire n’est pas connue', () => {
    expect(
      referentiel.rapprocher(chaine('Biyem-Assi', 'Aire inconnue'), true),
    ).toEqual({
      localiteId: 'd1',
      niveau: 'DISTRICT',
      raison: 'aire-inconnue',
    });
  });

  it('ne choisit pas entre deux aires de même nom dans un même district', () => {
    expect(
      referentiel.rapprocher(chaine('Biyem-Assi', 'Mbankomo'), true),
    ).toMatchObject({
      localiteId: 'd1',
      raison: 'aire-ambigue',
    });
  });

  it('départage deux districts homonymes par la région', () => {
    expect(
      referentiel.rapprocher(chaine('Bafia', null, 'Littoral'), true)
        .localiteId,
    ).toBe('d4');
    expect(
      referentiel.rapprocher(chaine('Bafia', null, 'Centre'), true).localiteId,
    ).toBe('d3');
    // Sans région, deux districts possibles : on ne devine pas.
    expect(
      referentiel.rapprocher(chaine('Bafia', null, null), true),
    ).toMatchObject({
      localiteId: null,
      raison: 'district-ambigu',
    });
  });

  it('ne rattache rien quand le district est inconnu ou absent de la chaîne', () => {
    expect(
      referentiel.rapprocher(chaine('District imaginaire', 'X'), true),
    ).toMatchObject({
      localiteId: null,
      raison: 'district-inconnu',
    });
    expect(referentiel.rapprocher(chaine(null, null), false)).toMatchObject({
      localiteId: null,
      raison: 'chaine-incomplete',
    });
  });
});

describe('rapprochement de la hiérarchie', () => {
  it('compte, niveau par niveau, ce que nous avons et ce qui nous manque', () => {
    const rapport = rapprocherHierarchie(
      [
        { niveau: 'region', nom: 'Centre' },
        { niveau: 'region', nom: 'Centre' },
        { niveau: 'district', nom: 'District de santé de Nylon' },
        { niveau: 'district', nom: 'Inconnu' },
        { niveau: 'commune', nom: 'Yaoundé 6' },
      ],
      referentiel,
    );
    expect(rapport.region).toEqual({ mfl: 1, trouves: 1, absents: [] });
    expect(rapport.district).toEqual({
      mfl: 2,
      trouves: 1,
      absents: ['Inconnu'],
    });
    // Notre référentiel n'a pas encore de communes : toutes sont à créer.
    expect(rapport.commune).toEqual({
      mfl: 1,
      trouves: 0,
      absents: ['Yaoundé 6'],
    });
  });
});
