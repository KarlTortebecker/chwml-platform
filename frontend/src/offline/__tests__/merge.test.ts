import { describe, expect, it } from 'vitest';
import { appliquerChoix, cumulerCorps, egal, fusionner, MASQUE, sansMasque, superposer } from '../merge';

const base = {
  nomComplet: 'Ngono Marie',
  telephone: '677000001',
  dateNaissance: '1990-05-01',
  nombreEnfants: 2,
  adresse: { region: 'Centre', departement: 'Mfoundi', quartierDomicile: 'Bastos' },
  categories: [{ id: 'c1', ascpId: 'a', type: 'ASCP', anneeDebut: '2020-01-01' }],
};

describe('fusionner (merge à 3 voies)', () => {
  it("n'envoie que ce que l'agent a réellement modifié", () => {
    // Le formulaire renvoie tout, y compris les valeurs qu'il a chargées telles quelles.
    const mien = { nomComplet: 'Ngono Marie', telephone: '677999999', adresse: { region: 'Centre' } };
    const { patch, conflits } = fusionner(base, mien, base);
    expect(patch).toEqual({ telephone: '677999999' });
    expect(conflits).toEqual([]);
  });

  it("n'écrase pas ce qu'un autre a modifié sur un champ que l'agent n'a pas touché", () => {
    const serveur = { ...base, telephone: '677555555' };
    const mien = { nomComplet: 'Ngono Marie-Claire', telephone: '677000001' }; // téléphone : valeur périmée du formulaire
    const { patch, conflits } = fusionner(base, mien, serveur);
    expect(patch).toEqual({ nomComplet: 'Ngono Marie-Claire' });
    expect(conflits).toEqual([]);
  });

  it('signale un conflit quand les deux côtés ont modifié le même champ différemment', () => {
    const serveur = { ...base, nomComplet: 'Ngono M.' };
    const { patch, conflits } = fusionner(base, { nomComplet: 'Ngono Marie-Claire' }, serveur);
    expect(patch).toEqual({});
    expect(conflits).toEqual([
      { champ: 'nomComplet', base: 'Ngono Marie', mien: 'Ngono Marie-Claire', serveur: 'Ngono M.' },
    ]);
  });

  it('ne signale rien quand les deux côtés ont abouti à la même valeur', () => {
    const serveur = { ...base, telephone: '677999999' };
    const { patch, conflits } = fusionner(base, { telephone: '677999999' }, serveur);
    expect(patch).toEqual({});
    expect(conflits).toEqual([]);
  });

  it('compare les objets intégrés champ par champ (adresse.region)', () => {
    const serveur = { ...base, adresse: { ...base.adresse, region: 'Littoral', departement: 'Wouri' } };
    const mien = { adresse: { region: 'Ouest', departement: 'Mfoundi', quartierDomicile: 'Melen' } };
    const { patch, conflits } = fusionner(base, mien, serveur);
    // region : modifiée des deux côtés -> conflit ; departement inchangé chez moi -> rien ;
    // quartier : que moi -> envoyé.
    expect(patch).toEqual({ adresse: { quartierDomicile: 'Melen' } });
    expect(conflits.map((c) => c.champ)).toEqual(['adresse.region']);
  });

  it('traite vide, null et absent comme équivalents, et une date ISO comme sa date', () => {
    const b = { ...base, dateNaissance: '1990-05-01', email: null };
    const { patch } = fusionner(b, { dateNaissance: '1990-05-01T00:00:00.000Z', email: '' }, b);
    expect(patch).toEqual({});
  });

  it('un nombre saisi comme texte ne compte pas comme une modification', () => {
    const { patch } = fusionner(base, { nombreEnfants: '2' }, base);
    expect(patch).toEqual({});
  });

  it('arbitre une collection en bloc, en ignorant ids et horodatages techniques', () => {
    // Le serveur a réécrit la collection : mêmes données, autres identifiants -> pas de conflit.
    const reecrite = { ...base, categories: [{ id: 'nouveau', ascpId: 'a', type: 'ASCP', anneeDebut: '2020-01-01' }] };
    const dto = { categories: [{ type: 'ASCP', anneeDebut: '2020-01-01' }, { type: 'APS' }] };
    expect(fusionner(base, dto, reecrite).conflits).toEqual([]);
    expect(fusionner(base, dto, reecrite).patch).toEqual(dto);

    // Le serveur l'a réellement changée -> conflit de collection.
    const changee = { ...base, categories: [{ id: 'x', type: 'ACCRA' }] };
    const r = fusionner(base, dto, changee);
    expect(r.conflits).toHaveLength(1);
    expect(r.conflits[0]).toMatchObject({ champ: 'categories', collection: true });
    expect(r.patch).toEqual({});
  });

  it('ne renvoie jamais une valeur masquée', () => {
    const { patch } = fusionner(base, { telephone: MASQUE, adresse: { region: MASQUE } }, base);
    expect(patch).toEqual({});
    expect(sansMasque({ telephone: MASQUE, nomComplet: 'X', adresse: { region: MASQUE, quartierDomicile: 'Y' } })).toEqual({
      nomComplet: 'X',
      adresse: { quartierDomicile: 'Y' },
    });
  });

  it('ignore les clés de pilotage du formulaire', () => {
    const { patch } = fusionner(base, { motif: 'x', clientRef: 'y', baseUpdatedAt: 'z', prenom: 'Claire' }, base);
    expect(patch).toEqual({ prenom: 'Claire' });
  });
});

describe('appliquerChoix', () => {
  it("ajoute au patch les champs où l'agent garde sa version", () => {
    const serveur = { ...base, nomComplet: 'Autre', adresse: { ...base.adresse, region: 'Littoral' } };
    const mien = { nomComplet: 'Ma version', adresse: { region: 'Ouest', quartierDomicile: 'Melen' } };
    const fusion = fusionner(base, mien, serveur);
    expect(fusion.conflits.map((c) => c.champ).sort()).toEqual(['adresse.region', 'nomComplet']);

    const patch = appliquerChoix(fusion, mien, { nomComplet: 'mien', 'adresse.region': 'serveur' });
    expect(patch).toEqual({ nomComplet: 'Ma version', adresse: { quartierDomicile: 'Melen' } });
  });

  it('reprend une collection entière quand elle est choisie', () => {
    const dto = { categories: [{ type: 'APS' }] };
    const fusion = fusionner(base, dto, { ...base, categories: [{ type: 'ACCRA' }] });
    expect(appliquerChoix(fusion, dto, { categories: 'mien' })).toEqual(dto);
    expect(appliquerChoix(fusion, dto, { categories: 'serveur' })).toEqual({});
  });
});

describe('superposer', () => {
  const refs = {
    modules: new Map([['m1', { id: 'm1', libelle: 'Paludisme' }]]),
    ressources: new Map([['r1', { id: 'r1', libelle: 'Vélo' }]]),
  };

  it('rend les collections dans la forme de la fiche détail, avec les libellés des référentiels', () => {
    const fiche = superposer(
      { id: 'x', adresse: { region: 'Centre' } },
      {
        adresse: { departement: 'Mfoundi' },
        supervision: { frequence: 'MENSUELLE' },
        parcoursFormation: { anneeEnrolement: 2021, validations: [{ moduleFormationId: 'm1', anneeValidation: 2022 }] },
        dotations: [{ ressourceId: 'r1' }, { ressourceId: 'inconnue' }],
        besoinsRenforcementModuleIds: ['m1'],
      },
      refs,
    ) as Record<string, any>;

    expect(fiche.adresse).toEqual({ region: 'Centre', departement: 'Mfoundi' });
    expect(fiche.supervisions).toEqual([{ frequence: 'MENSUELLE' }]);
    expect(fiche.parcoursFormation.validations[0].moduleFormation.libelle).toBe('Paludisme');
    expect(fiche.dotations[0].ressource.libelle).toBe('Vélo');
    // Référence inconnue : la ligne existe sans casser l'affichage.
    expect(fiche.dotations[1].ressource).toEqual({ id: 'inconnue' });
    expect(fiche.besoinsRenforcement[0].moduleFormation.libelle).toBe('Paludisme');
  });

  it('ne modifie pas la fiche d\'origine', () => {
    const origine = { id: 'x', adresse: { region: 'Centre' } };
    superposer(origine, { adresse: { region: 'Ouest' } }, refs);
    expect(origine.adresse.region).toBe('Centre');
  });
});

describe('cumulerCorps', () => {
  it('garde la dernière valeur de chaque champ et fusionne les objets intégrés', () => {
    expect(
      cumulerCorps(
        { nomComplet: 'A', adresse: { region: 'Centre', departement: 'Mfoundi' } },
        { nomComplet: 'B', adresse: { departement: 'Nyong-et-Kellé' } },
      ),
    ).toEqual({ nomComplet: 'B', adresse: { region: 'Centre', departement: 'Nyong-et-Kellé' } });
  });
});

describe('egal', () => {
  it("ignore l'ordre des tableaux", () => {
    expect(egal([{ type: 'A' }, { type: 'B' }], [{ type: 'B' }, { type: 'A' }])).toBe(true);
  });
});
