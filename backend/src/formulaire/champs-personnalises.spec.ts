import {
  DefinitionChamp,
  TypeChamp,
  conditionRemplie,
  fusionnerValeurs,
  normaliserValeur,
  validerChampsPersonnalises,
  verifierDefinition,
} from './champs-personnalises';

const def = (
  partiel: Partial<DefinitionChamp> & { cle: string },
): DefinitionChamp => ({
  type: TypeChamp.TEXTE,
  obligatoire: false,
  valeurUnique: false,
  actif: true,
  options: [],
  condition: null,
  ...partiel,
});

const LISTE = def({
  cle: 'type_contrat',
  type: TypeChamp.LISTE,
  options: [
    { valeur: 'permanent', libelle: 'Permanent' },
    { valeur: 'temporaire', libelle: 'Temporaire' },
  ],
});

describe('normalisation des valeurs', () => {
  it('un champ vide devient null, quel que soit le type', () => {
    for (const type of Object.values(TypeChamp)) {
      expect(normaliserValeur(def({ cle: 'x', type }), '')).toEqual({
        valeur: null,
      });
      expect(normaliserValeur(def({ cle: 'x', type }), null)).toEqual({
        valeur: null,
      });
    }
  });

  it('lit les nombres, y compris avec une virgule', () => {
    const d = def({ cle: 'n', type: TypeChamp.NOMBRE });
    expect(normaliserValeur(d, '12,5')).toEqual({ valeur: 12.5 });
    expect(normaliserValeur(d, 3)).toEqual({ valeur: 3 });
    expect(normaliserValeur(d, 'beaucoup')).toHaveProperty('erreur');
  });

  it('refuse une date impossible et ne garde que le jour', () => {
    const d = def({ cle: 'd', type: TypeChamp.DATE });
    expect(normaliserValeur(d, '2024-02-30')).toHaveProperty('erreur');
    expect(normaliserValeur(d, '2024-02-29T10:00:00Z')).toEqual({
      valeur: '2024-02-29',
    });
  });

  it('limite une liste à ses valeurs et dédouble une liste multiple', () => {
    expect(normaliserValeur(LISTE, 'permanent')).toEqual({
      valeur: 'permanent',
    });
    expect(normaliserValeur(LISTE, 'autre')).toHaveProperty('erreur');
    const multi = def({
      cle: 'm',
      type: TypeChamp.LISTE_MULTIPLE,
      options: LISTE.options,
    });
    expect(normaliserValeur(multi, ['permanent', 'permanent'])).toEqual({
      valeur: ['permanent'],
    });
    expect(normaliserValeur(multi, ['permanent', 'x'])).toHaveProperty(
      'erreur',
    );
  });

  it('accepte true/false en texte pour un oui/non', () => {
    const d = def({ cle: 'o', type: TypeChamp.OUI_NON });
    expect(normaliserValeur(d, 'false')).toEqual({ valeur: false });
    expect(normaliserValeur(d, 'peut-être')).toHaveProperty('erreur');
  });
});

describe('validation d’une fiche', () => {
  const definitions = [
    LISTE,
    def({
      cle: 'duree_contrat',
      type: TypeChamp.NOMBRE,
      obligatoire: true,
      condition: { cle: 'type_contrat', valeurs: ['temporaire'] },
    }),
    def({ cle: 'remarque', obligatoire: true }),
  ];

  it('à la création, exige les champs obligatoires affichés', () => {
    const r = validerChampsPersonnalises(
      definitions,
      { type_contrat: 'permanent' },
      {},
      true,
    );
    expect(r.erreurs).toEqual([
      { cle: 'remarque', message: 'Champ obligatoire' },
    ]);
  });

  it('exige un champ conditionnel seulement quand sa condition est remplie', () => {
    const r = validerChampsPersonnalises(
      definitions,
      { type_contrat: 'temporaire', remarque: 'ok' },
      {},
      true,
    );
    expect(r.erreurs).toEqual([
      { cle: 'duree_contrat', message: 'Champ obligatoire' },
    ]);
  });

  it('efface un champ dont la condition cesse d’être remplie', () => {
    const r = validerChampsPersonnalises(
      definitions,
      { type_contrat: 'permanent' },
      { type_contrat: 'temporaire', duree_contrat: 6, remarque: 'ok' },
      false,
    );
    expect(r.erreurs).toEqual([]);
    expect(r.valeurs).toEqual({
      type_contrat: 'permanent',
      duree_contrat: null,
    });
  });

  it('à la modification, ne contrôle que les champs envoyés (une fiche ancienne reste modifiable)', () => {
    const r = validerChampsPersonnalises(
      definitions,
      { type_contrat: 'permanent' },
      {},
      false,
    );
    expect(r.erreurs).toEqual([]);
  });

  it('ne laisse pas vider un champ obligatoire envoyé vide', () => {
    const r = validerChampsPersonnalises(
      definitions,
      { remarque: '' },
      { remarque: 'avant' },
      false,
    );
    expect(r.erreurs).toEqual([
      { cle: 'remarque', message: 'Champ obligatoire' },
    ]);
  });

  it('refuse un champ inconnu ou désactivé', () => {
    const r = validerChampsPersonnalises(
      [...definitions, def({ cle: 'ancien', actif: false })],
      { ancien: 'x', fantome: 'y' },
      {},
      false,
    );
    expect(r.erreurs.map((e) => e.cle).sort()).toEqual(['ancien', 'fantome']);
  });

  it('fusionne en retirant les clés effacées', () => {
    expect(fusionnerValeurs({ a: 1, b: 2 }, { b: null, c: 3 })).toEqual({
      a: 1,
      c: 3,
    });
  });
});

describe('conditions', () => {
  it('compare aussi les listes multiples et les booléens', () => {
    expect(
      conditionRemplie({ cle: 'm', valeurs: ['x'] }, { m: ['y', 'x'] }),
    ).toBe(true);
    expect(conditionRemplie({ cle: 'o', valeurs: ['true'] }, { o: true })).toBe(
      true,
    );
    expect(
      conditionRemplie({ cle: 'o', valeurs: ['true'] }, { o: false }),
    ).toBe(false);
    expect(conditionRemplie({ cle: 'o', valeurs: ['true'] }, {})).toBe(false);
    expect(conditionRemplie(null, {})).toBe(true);
  });
});

describe('définition d’un champ', () => {
  const reservees = new Set(['nomComplet']);

  it('refuse un identifiant invalide ou réservé', () => {
    const base = { type: TypeChamp.TEXTE, options: [], condition: null };
    expect(
      verifierDefinition({ cle: 'Mauvais Nom', ...base }, [], reservees),
    ).not.toEqual([]);
    expect(
      verifierDefinition({ cle: 'nomComplet', ...base }, [], reservees),
    ).not.toEqual([]);
    expect(
      verifierDefinition({ cle: 'taille_fiche', ...base }, [], reservees),
    ).toEqual([]);
  });

  it('exige des valeurs pour une liste, et seulement pour une liste', () => {
    expect(
      verifierDefinition(
        { cle: 'liste_x', type: TypeChamp.LISTE, options: [], condition: null },
        [],
        reservees,
      ),
    ).not.toEqual([]);
    expect(
      verifierDefinition(
        {
          cle: 'texte_x',
          type: TypeChamp.TEXTE,
          options: [{ valeur: 'a', libelle: 'A' }],
          condition: null,
        },
        [],
        reservees,
      ),
    ).not.toEqual([]);
  });

  it('vérifie que la condition vise un champ existant et une de ses valeurs', () => {
    const cible = { ...LISTE };
    const ok = verifierDefinition(
      {
        cle: 'duree',
        type: TypeChamp.NOMBRE,
        options: [],
        condition: { cle: 'type_contrat', valeurs: ['temporaire'] },
      },
      [cible],
      reservees,
    );
    expect(ok).toEqual([]);
    const mauvaiseValeur = verifierDefinition(
      {
        cle: 'duree',
        type: TypeChamp.NOMBRE,
        options: [],
        condition: { cle: 'type_contrat', valeurs: ['inconnue'] },
      },
      [cible],
      reservees,
    );
    expect(mauvaiseValeur[0]).toContain("n'existe pas dans le champ");
    const absent = verifierDefinition(
      {
        cle: 'duree',
        type: TypeChamp.NOMBRE,
        options: [],
        condition: { cle: 'nope', valeurs: ['x'] },
      },
      [cible],
      reservees,
    );
    expect(absent[0]).toContain("n'existe pas");
  });

  it('détecte une dépendance circulaire', () => {
    const a = def({
      cle: 'champ_a',
      condition: { cle: 'champ_b', valeurs: ['x'] },
    });
    const problemes = verifierDefinition(
      {
        cle: 'champ_b',
        type: TypeChamp.TEXTE,
        options: [],
        condition: { cle: 'champ_a', valeurs: ['x'] },
      },
      [a],
      reservees,
    );
    expect(problemes).toContain('Dépendance circulaire entre champs');
  });
});

describe('conditions sur un champ de base', () => {
  const duree = def({
    cle: 'duree_contrat',
    type: TypeChamp.NOMBRE,
    obligatoire: true,
    condition: { cle: 'contrat_typeContrat', valeurs: ['TEMPORAIRE'] },
  });
  const typesContrat = (cle: string) =>
    cle === 'contrat_typeContrat' ? ['PERMANENT', 'TEMPORAIRE'] : null;

  it('exige la durée quand le type de contrat de la fiche est temporaire', () => {
    const r = validerChampsPersonnalises([duree], {}, {}, true, {
      contrat_typeContrat: 'TEMPORAIRE',
    });
    expect(r.erreurs).toEqual([
      { cle: 'duree_contrat', message: 'Champ obligatoire' },
    ]);
  });

  it('ne l’exige pas, et efface une valeur ancienne, quand le contrat est permanent', () => {
    const r = validerChampsPersonnalises(
      [duree],
      {},
      { duree_contrat: 6 },
      false,
      { contrat_typeContrat: 'PERMANENT' },
    );
    expect(r.erreurs).toEqual([]);
    expect(r.valeurs).toEqual({ duree_contrat: null });
  });

  it('sans valeur pour le champ de base, le champ conditionnel reste masqué', () => {
    const r = validerChampsPersonnalises([duree], {}, {}, true, {});
    expect(r.erreurs).toEqual([]);
  });

  it('accepte une condition sur un champ de base et vérifie ses valeurs', () => {
    const base = { type: TypeChamp.NOMBRE, options: [] };
    const ok = verifierDefinition(
      {
        cle: 'duree_contrat',
        ...base,
        condition: { cle: 'contrat_typeContrat', valeurs: ['TEMPORAIRE'] },
      },
      [],
      new Set(),
      typesContrat,
    );
    expect(ok).toEqual([]);
    const ko = verifierDefinition(
      {
        cle: 'duree_contrat',
        ...base,
        condition: { cle: 'contrat_typeContrat', valeurs: ['CDD'] },
      },
      [],
      new Set(),
      typesContrat,
    );
    expect(ko[0]).toContain("n'existe pas dans le champ");
    const inconnu = verifierDefinition(
      {
        cle: 'duree_contrat',
        ...base,
        condition: { cle: 'telephone', valeurs: ['x'] },
      },
      [],
      new Set(),
      typesContrat,
    );
    expect(inconnu[0]).toContain('ne peut pas commander');
  });
});
