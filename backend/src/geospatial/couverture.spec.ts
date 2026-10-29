import {
  Couche,
  LigneEffectifs,
  Referentiel,
  champsCalcules,
  classeCouverture,
  remplirCouche,
} from './couverture';

const feature = (properties: Record<string, unknown>) => ({
  type: 'Feature' as const,
  geometry: null,
  properties,
});
const couche = (...features: ReturnType<typeof feature>[]): Couche => ({
  type: 'FeatureCollection',
  features,
});
const ligne = (
  region: string,
  district: string | null,
  aire: string | null,
  actifs: number,
  inactifs = 0,
  ascp = 0,
): LigneEffectifs => ({
  region,
  district,
  aire,
  actifs,
  inactifs,
  ascp,
  accra: 0,
  aps: 0,
  pereEducateur: 0,
  mereNavigatrice: 0,
  relais: 0,
  autres: 0,
});

describe('classe de couverture (norme : 1 ASCp pour 1 000 habitants)', () => {
  it.each([
    [900, 1, 'couverte'],
    [1000, 1, 'couverte'],
    [2499, 1, 'couverte_si_urbain'],
    [2500, 1, 'sous_couverte'],
    [5000, 0, 'aucun_ascp_actif'],
    [null, 3, 'pop_manquante'],
  ])('%s habitants, %s ASCp → %s', (pop, ascp, attendue) => {
    expect(classeCouverture(pop, ascp)).toBe(attendue);
  });
});

describe('champs calculés', () => {
  it('suit le contrat du SIG-ASC (nombres, pourcentage seulement au-delà de 5 ASC)', () => {
    const c = champsCalcules(
      {
        actifs: 9,
        inactifs: 1,
        ascp: 4,
        accra: 1,
        aps: 0,
        pereEducateur: 0,
        mereNavigatrice: 0,
        relais: 4,
        autres: 2,
      },
      6000,
    );
    expect(c).toMatchObject({
      EFF_TOT_A: 9,
      EFF_ASCP_A: 4,
      EFF_RC_A: 4,
      EFF_OTH_A: 2,
      EFF_TOT_I: 1,
      PCT_INACT: 10,
      RATIO_ASCP: 1500,
      RATIO_TOT: 666.7,
      CLASSE_CVG: 'couverte_si_urbain',
    });
    const petit = champsCalcules(
      {
        ...{ actifs: 3, inactifs: 1 },
        ascp: 0,
        accra: 0,
        aps: 0,
        pereEducateur: 0,
        mereNavigatrice: 0,
        relais: 0,
        autres: 0,
      },
      1000,
    );
    expect(petit.PCT_INACT).toBeNull();
    expect(petit.RATIO_ASCP).toBeNull();
  });
});

describe('remplissage des couches', () => {
  const aires = couche(
    feature({
      Code_AS: '01AAA01',
      Nom_AS: 'Abem',
      District_S: 'Akonolinga',
      Code_DS: 'AKO',
      Nom_Dept: 'Nyong et Mfoumou',
      Nom_Arrond: 'Akonolinga',
      Nom_Region: 'Centre',
      popTotal: 2000,
    }),
    feature({
      Code_AS: '01AAA02',
      Nom_AS: 'Ancien nom',
      District_S: 'Akonolinga',
      Code_DS: 'AKO',
      Nom_Dept: 'Nyong et Mfoumou',
      Nom_Arrond: 'Akonolinga',
      Nom_Region: 'Centre',
      popTotal: 1000,
    }),
  );
  // Le référentiel du LMASC nomme la seconde aire autrement que la couche : le code fait le lien.
  const referentiel: Referentiel = {
    districts: new Map([['DS-AKO', 'Akonolinga']]),
    aires: new Map([
      ['01AAA01', { aire: 'Abem', district: 'Akonolinga' }],
      ['01AAA02', { aire: 'Nouveau nom', district: 'Akonolinga' }],
    ]),
  };
  const lignes = [
    ligne('Centre', 'Akonolinga', 'Abem', 2, 0, 2),
    ligne('Centre', 'Akonolinga', 'Nouveau nom', 1, 1, 1),
    // Aire inconnue de la couche : compte pour la région et le district, pas pour les aires.
    ligne('Centre', 'Akonolinga', 'Aire nouvelle', 4),
  ];

  it('compte les aires par le code du référentiel', () => {
    const { couche: c, localisation } = remplirCouche(
      'aires_sante',
      aires,
      aires,
      lignes,
      referentiel,
    );
    expect(c.features.map((f) => f.properties.EFF_TOT_A)).toEqual([2, 1]);
    expect(c.features[0].properties.RATIO_ASCP).toBe(1000);
    expect(c.features[0].properties.CLASSE_CVG).toBe('couverte');
    expect(localisation).toEqual({ fiches: 8, rattachees: 4 });
  });

  it('compte régions et districts depuis l’adresse, départements depuis leurs aires', () => {
    const regions = couche(feature({ NAME_1: 'Centre', POP_TOT: 30000 }));
    const r = remplirCouche('regions', regions, aires, lignes, referentiel);
    expect(r.couche.features[0].properties).toMatchObject({
      EFF_TOT_A: 7,
      EFF_TOT_I: 1,
      NB_AIRES: 2,
    });

    const districts = couche(
      feature({
        District_S: 'Akonolinga (ancien)',
        Code_DS: 'AKO',
        POP_TOT: 3000,
      }),
    );
    expect(
      remplirCouche('districts_sante', districts, aires, lignes, referentiel)
        .couche.features[0].properties.EFF_TOT_A,
    ).toBe(7);

    const departements = couche(
      feature({ NAME_2: 'Nyong-et-Mfoumou', POP_TOT: 3000 }),
    );
    expect(
      remplirCouche('departements', departements, aires, lignes, referentiel)
        .couche.features[0].properties.EFF_TOT_A,
    ).toBe(3);
  });

  it('ne donne pas à un district récent les agents du district dont il reprend le code', () => {
    const districts = couche(
      feature({ District_S: 'Akonolinga', Code_DS: 'AKO', POP_TOT: 3000 }),
      feature({
        District_S: 'Nouveau district',
        Code_DS: 'AKO',
        POP_TOT: 1000,
      }),
    );
    const r = remplirCouche(
      'districts_sante',
      districts,
      aires,
      lignes,
      referentiel,
    );
    expect(r.couche.features.map((f) => f.properties.EFF_TOT_A)).toEqual([
      7, 0,
    ]);
  });

  it('remplace les effectifs fictifs d’une couche et met zéro là où il n’y a personne', () => {
    const regions = couche(
      feature({ NAME_1: 'Sud', POP_TOT: 1000, EFF_TOT_A: 999 }),
    );
    const r = remplirCouche('regions', regions, aires, lignes, referentiel);
    expect(r.couche.features[0].properties).toMatchObject({
      EFF_TOT_A: 0,
      CLASSE_CVG: 'aucun_ascp_actif',
    });
  });
});
