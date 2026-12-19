import {
  Couche,
  LigneEffectifs,
  Referentiel,
  champsCalcules,
  classeCouverture,
  remplirCouche,
  seuilDuMilieu,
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
  ascpNonRecenses = 0,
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
  ascpNonRecenses,
  fiches: actifs + inactifs + ascpNonRecenses,
});

describe('classe de couverture (norme : 1 ASCp pour 1 000 hab. en rural, 2 500 en urbain)', () => {
  it.each([
    [true, 900, 1, 1000, 'couverte'],
    [true, 1000, 1, 1000, 'couverte'],
    [true, 1001, 1, 1000, 'sous_couverte'],
    [true, 2499, 1, 2500, 'couverte'],
    [true, 2500, 1, 2500, 'couverte'],
    [true, 2501, 1, 2500, 'sous_couverte'],
    [true, 5000, 0, 1000, 'aucun_ascp_actif'],
    [false, 5000, 0, 1000, 'donnee_manquante'],
    [true, null, 3, 1000, 'donnee_manquante'],
  ])(
    'documenté %s, %s habitants, %s ASCp, seuil %s → %s',
    (documente, pop, ascp, seuil, attendue) => {
      expect(classeCouverture(documente, pop, ascp, seuil)).toBe(attendue);
    },
  );

  it('applique la norme urbaine aux seules aires urbaines (semi-urbain traité comme rural)', () => {
    expect(seuilDuMilieu('Urbaine')).toBe(2500);
    expect(seuilDuMilieu('Rurale')).toBe(1000);
    expect(seuilDuMilieu('Semi-urbaine')).toBe(1000);
    expect(seuilDuMilieu(undefined)).toBe(1000);
  });
});

describe('champs calculés', () => {
  const effectifs = {
    actifs: 9,
    inactifs: 1,
    ascp: 4,
    accra: 1,
    aps: 0,
    pereEducateur: 0,
    mereNavigatrice: 0,
    relais: 4,
    autres: 2,
    ascpNonRecenses: 3,
    fiches: 13,
  };

  it('suit le contrat du SIG-ASC (nombres, pourcentage seulement au-delà de 5 ASC)', () => {
    expect(champsCalcules(effectifs, 6000, true)).toMatchObject({
      EFF_TOT_A: 9,
      EFF_ASCP_A: 4,
      EFF_ASCP_NR: 3,
      EFF_ASCP_ANR: 7,
      EFF_RC_A: 4,
      EFF_OTH_A: 2,
      EFF_TOT_I: 1,
      PCT_INACT: 10,
      RATIO_ASCP: 1500,
      RATIO_TOT: 666.7,
      CLASSE_CVG: 'sous_couverte',
    });
    expect(champsCalcules(effectifs, 6000, true, 2500).CLASSE_CVG).toBe(
      'couverte',
    );
    const petit = champsCalcules(
      { ...effectifs, actifs: 3, ascp: 0, fiches: 4 },
      1000,
      true,
    );
    expect(petit.PCT_INACT).toBeNull();
  });

  it('ratio nul par convention si l’effectif documenté est nul, vide s’il n’est pas documenté', () => {
    const zero = { ...effectifs, ascp: 0 };
    expect(champsCalcules(zero, 1000, true)).toMatchObject({
      RATIO_ASCP: 0,
      CLASSE_CVG: 'aucun_ascp_actif',
    });
    expect(champsCalcules(zero, 1000, false)).toMatchObject({
      RATIO_ASCP: null,
      CLASSE_CVG: 'donnee_manquante',
    });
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
      Categorie_AS: 'Rurale',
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
      Categorie_AS: 'Urbaine',
      popTotal: 2400,
    }),
    // Aire que le registre ne connaît pas : « non résolue », exclue des totaux et du taux.
    feature({
      Code_AS: '01AAA03',
      Nom_AS: 'Sans fiche',
      District_S: 'Akonolinga',
      Code_DS: 'AKO',
      Nom_Dept: 'Nyong et Mfoumou',
      Nom_Arrond: 'Akonolinga',
      Nom_Region: 'Centre',
      Categorie_AS: 'Rurale',
      popTotal: 5000,
    }),
    // Aire dont le registre ne porte que des agents non recensés : documentée, sans ASCp actif.
    feature({
      Code_AS: '01AAA04',
      Nom_AS: 'Non recensés',
      District_S: 'Akonolinga',
      Code_DS: 'AKO',
      Nom_Dept: 'Nyong et Mfoumou',
      Nom_Arrond: 'Akonolinga',
      Nom_Region: 'Centre',
      Categorie_AS: 'Rurale',
      popTotal: 1000,
    }),
  );
  // Le référentiel du LMASC nomme la seconde aire autrement que la couche : le code fait le lien.
  const referentiel: Referentiel = {
    districts: new Map([['DS-AKO', 'Akonolinga']]),
    aires: new Map([
      ['01AAA01', { aire: 'Abem', district: 'Akonolinga' }],
      ['01AAA02', { aire: 'Nouveau nom', district: 'Akonolinga' }],
      ['01AAA03', { aire: 'Sans fiche', district: 'Akonolinga' }],
      ['01AAA04', { aire: 'Non recensés', district: 'Akonolinga' }],
    ]),
  };
  const lignes = [
    ligne('Centre', 'Akonolinga', 'Abem', 2, 0, 2),
    ligne('Centre', 'Akonolinga', 'Nouveau nom', 1, 1, 1, 2),
    // Aire inconnue de la couche : ses fiches ne rejoignent aucun total.
    ligne('Centre', 'Akonolinga', 'Aire nouvelle', 4),
    // Que des agents non recensés : l'aire est documentée (comme dans la base du Dr Wasnyo), sans ASCp actif.
    ligne('Centre', 'Akonolinga', 'Non recensés', 0, 0, 0, 3),
  ];

  it('classe chaque aire selon sa norme et distingue les aires sans fiche', () => {
    const { couche: c, localisation } = remplirCouche(
      'aires_sante',
      aires,
      aires,
      lignes,
      referentiel,
    );
    expect(c.features.map((f) => f.properties.EFF_TOT_A)).toEqual([2, 1, 0, 0]);
    expect(c.features[0].properties).toMatchObject({
      RATIO_ASCP: 1000,
      CLASSE_CVG: 'couverte',
    });
    // 2 400 habitants pour 1 ASCp : sous la norme rurale, mais l'aire est urbaine (2 500).
    expect(c.features[1].properties).toMatchObject({
      RATIO_ASCP: 2400,
      CLASSE_CVG: 'couverte',
      EFF_ASCP_NR: 2,
      EFF_ASCP_ANR: 3,
    });
    expect(c.features[2].properties).toMatchObject({
      CLASSE_CVG: 'donnee_manquante',
      RATIO_ASCP: null,
    });
    expect(c.features[3].properties).toMatchObject({
      CLASSE_CVG: 'aucun_ascp_actif',
      RATIO_ASCP: 0,
      EFF_ASCP_NR: 3,
      EFF_ASCP_ANR: 3,
    });
    expect(localisation).toEqual({ fiches: 13, rattachees: 9 });
  });

  it('additionne les aires documentées à chaque niveau, avec taux de couverture et aires non résolues', () => {
    const regions = couche(feature({ NAME_1: 'Centre' }));
    const r = remplirCouche('regions', regions, aires, lignes, referentiel);
    expect(r.couche.features[0].properties).toMatchObject({
      EFF_TOT_A: 3,
      EFF_ASCP_A: 3,
      EFF_TOT_I: 1,
      POP_TOT: 5400,
      NB_AIRES: 4,
      NB_AIRES_NON_RESOLUES: 1,
      NB_AIRES_COUVERTES: 2,
      TAUX_COUVERTURE: 2 / 3,
    });
    // 5 400 habitants pour 3 ASCp : 1 800 hab./ASCp, au-dessus de la norme rurale.
    expect(r.couche.features[0].properties.CLASSE_CVG).toBe('sous_couverte');

    const districts = couche(
      feature({ District_S: 'Akonolinga (ancien)', Code_DS: 'AKO' }),
    );
    expect(
      remplirCouche('districts_sante', districts, aires, lignes, referentiel)
        .couche.features[0].properties.EFF_TOT_A,
    ).toBe(3);

    const departements = couche(feature({ NAME_2: 'Nyong-et-Mfoumou' }));
    expect(
      remplirCouche('departements', departements, aires, lignes, referentiel)
        .couche.features[0].properties.EFF_TOT_A,
    ).toBe(3);

    const arrondissements = couche(feature({ NAME_3: 'Akonolinga' }));
    expect(
      remplirCouche(
        'arrondissements',
        arrondissements,
        aires,
        lignes,
        referentiel,
      ).couche.features[0].properties.NB_AIRES,
    ).toBe(4);
  });

  it('ne donne pas à un district récent les agents du district dont il reprend le code', () => {
    const districts = couche(
      feature({ District_S: 'Akonolinga', Code_DS: 'AKO' }),
      feature({ District_S: 'Nouveau district', Code_DS: 'AKO' }),
    );
    const r = remplirCouche(
      'districts_sante',
      districts,
      aires,
      lignes,
      referentiel,
    );
    expect(r.couche.features.map((f) => f.properties.EFF_TOT_A)).toEqual([
      3, 0,
    ]);
  });

  it('remplace les effectifs fictifs d’une couche et laisse vide ce que le registre ne documente pas', () => {
    const regions = couche(feature({ NAME_1: 'Sud', EFF_TOT_A: 999 }));
    const r = remplirCouche('regions', regions, aires, lignes, referentiel);
    expect(r.couche.features[0].properties).toMatchObject({
      EFF_TOT_A: 0,
      CLASSE_CVG: 'donnee_manquante',
      POP_TOT: null,
    });
  });
});
