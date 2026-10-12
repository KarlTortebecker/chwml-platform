import {
  coordonneesValides,
  estFosa,
  extraireFosas,
  lireCoordonneesFhir,
  lireIdentifiantsAttributs,
  lireUnites,
} from './mfl.parser';
import { ATTRIBUTS_PAR_DEFAUT, MflError } from './mfl.types';

const ids = lireIdentifiantsAttributs();

const hier = (Id: string, Name: string, Parent?: string) => ({
  Id,
  Name,
  ShortName: Name,
  ...(Parent ? { Parent: { Id: Parent } } : {}),
});

const fosa = (
  Id: string,
  Name: string,
  Parent: string,
  extras: Record<string, string> = {},
) => ({
  Id,
  Name,
  Code: `OU${Id}`,
  Parent: { Id: Parent },
  AttributeValues: Object.entries({
    [ATTRIBUTS_PAR_DEFAUT.statut]: 'Publique',
    [ATTRIBUTS_PAR_DEFAUT.type]: 'CentreSante',
    [ATTRIBUTS_PAR_DEFAUT.guid]: `guid-${Id}`,
    ...extras,
  }).map(([cleAttribut, Value]) => ({ Attribute: { Id: cleAttribut }, Value })),
});

const arbre = [
  hier('r', 'Centre'),
  hier('d', 'Mfoundi', 'r'),
  hier('ds', 'Biyem-Assi', 'd'),
  hier('c', 'Yaoundé 6', 'ds'),
  hier('a', 'Biyem-Assi Urbain', 'c'),
  fosa('f1', 'CSI Biyem-Assi', 'a'),
];

describe('lecture de l’export DHIS2', () => {
  it('lit les unités et leurs attributs, en PascalCase comme en camelCase', () => {
    const { unites, ignorees } = lireUnites({
      organisationUnits: [
        {
          Id: 'x',
          Name: 'CSI X',
          Code: 'C1',
          Parent: { Id: 'p' },
          AttributeValues: [
            { Attribute: { Id: 'aT1Statut01' }, Value: 'Publique' },
          ],
        },
        {
          id: 'y',
          name: 'CSI Y',
          parent: { id: 'p' },
          attributeValues: [
            { attribute: { id: 'AT1STATUT01' }, value: 'PriveeLaique' },
          ],
        },
        { Name: 'sans identifiant' },
        'pas un objet',
      ],
    });
    expect(ignorees).toBe(2);
    expect(unites).toHaveLength(2);
    expect(unites[0]).toMatchObject({ id: 'x', code: 'C1', parentId: 'p' });
    // Les identifiants d'attributs se comparent sans tenir compte de la casse.
    expect(unites[1].attributs['at1statut01']).toBe('PriveeLaique');
  });

  it('refuse un document qui n’est pas un export DHIS2, avec un message utile', () => {
    expect(() => lireUnites({ Bundle: [] })).toThrow(MflError);
    expect(() => lireUnites(null)).toThrow(/organisationUnits/);
  });

  it('accepte des identifiants d’attributs remplacés par la configuration', () => {
    expect(lireIdentifiantsAttributs('{"statut":"autreId"}').statut).toBe(
      'autreId',
    );
    expect(lireIdentifiantsAttributs('{"statut":"autreId"}').type).toBe(
      ATTRIBUTS_PAR_DEFAUT.type,
    );
    expect(() => lireIdentifiantsAttributs('pas du json')).toThrow(
      /MFL_ATTRIBUTS_JSON/,
    );
  });
});

describe('reconstitution des FOSA et de leur chaîne', () => {
  it('distingue les FOSA des niveaux de la hiérarchie', () => {
    const { unites } = lireUnites({ organisationUnits: arbre });
    expect(unites.filter((u) => estFosa(u, ids)).map((u) => u.id)).toEqual([
      'f1',
    ]);
  });

  it('remonte région, département, district, commune et aire de santé', () => {
    const { unites } = lireUnites({ organisationUnits: arbre });
    const { fosas, hierarchie } = extraireFosas(unites, ids);
    expect(fosas).toHaveLength(1);
    expect(fosas[0].chaine).toEqual({
      region: 'Centre',
      departement: 'Mfoundi',
      district: 'Biyem-Assi',
      commune: 'Yaoundé 6',
      aire: 'Biyem-Assi Urbain',
    });
    expect(fosas[0].chaineComplete).toBe(true);
    expect(fosas[0]).toMatchObject({
      code: 'OUf1',
      guid: 'guid-f1',
      type: 'CentreSante',
      statut: 'Publique',
    });
    expect(hierarchie.map((h) => h.niveau).sort()).toEqual([
      'aire',
      'commune',
      'departement',
      'district',
      'region',
    ]);
  });

  it('écarte une racine « pays » au-dessus de la région', () => {
    const { unites } = lireUnites({
      organisationUnits: [
        hier('pays', 'Cameroun'),
        hier('r', 'Centre', 'pays'),
        ...arbre.slice(1),
      ],
    });
    const { fosas } = extraireFosas(unites, ids);
    expect(fosas[0].chaine.region).toBe('Centre');
    expect(fosas[0].chaine.aire).toBe('Biyem-Assi Urbain');
    expect(fosas[0].chaineComplete).toBe(true);
  });

  it('sur un export partiel (sans les parents), la chaîne est incomplète', () => {
    const { unites } = lireUnites({
      organisationUnits: [fosa('f2', 'CSI seul', 'a-inconnue')],
    });
    const { fosas } = extraireFosas(unites, ids);
    expect(fosas[0].chaineComplete).toBe(false);
    expect(fosas[0].chaine.district).toBeNull();
  });

  it('signale un identifiant en double plutôt que de le compter deux fois', () => {
    const { unites } = lireUnites({
      organisationUnits: [...arbre, fosa('f1', 'CSI doublon', 'a')],
    });
    const { fosas, avertissements } = extraireFosas(unites, ids);
    expect(fosas).toHaveLength(1);
    expect(avertissements.join(' ')).toMatch(/double/);
  });

  it('ne boucle pas sur une hiérarchie circulaire', () => {
    const { unites } = lireUnites({
      organisationUnits: [
        hier('a', 'A', 'b'),
        hier('b', 'B', 'a'),
        fosa('f', 'CSI', 'a'),
      ],
    });
    const { fosas, avertissements } = extraireFosas(unites, ids);
    expect(fosas).toHaveLength(1);
    expect(avertissements.join(' ')).toMatch(/Boucle/);
  });
});

describe('coordonnées', () => {
  it('tient (0, 0) et les points hors du pays pour inconnus', () => {
    expect(coordonneesValides(0, 0)).toBeNull();
    expect(coordonneesValides(48.85, 2.35)).toBeNull();
    expect(coordonneesValides('3.8', '11.5')).toBeNull();
    expect(coordonneesValides(3.848, 11.502)).toEqual({
      lat: 3.848,
      lng: 11.502,
    });
  });

  it('lit les coordonnées du Bundle FHIR par code de FOSA', () => {
    const entree = (code: string, lat: number, lng: number) => ({
      resource: {
        identifier: [{ value: code }],
        address: [
          {
            extension: [
              { url: 'latitude', valueDecimal: lat },
              { url: 'longitude', valueDecimal: lng },
            ],
          },
        ],
      },
    });
    const { parCode, ecartees } = lireCoordonneesFhir({
      entry: [entree('CE025L149', 3.9, 11.5), entree('CE025L150', 0, 0)],
    });
    expect(parCode.get('CE025L149')).toEqual({ lat: 3.9, lng: 11.5 });
    expect(parCode.has('CE025L150')).toBe(false);
    expect(ecartees).toBe(1);
  });

  it('tolère un Bundle vide ou inattendu', () => {
    expect(lireCoordonneesFhir(null).parCode.size).toBe(0);
    expect(lireCoordonneesFhir({ entry: 'x' }).parCode.size).toBe(0);
  });
});
