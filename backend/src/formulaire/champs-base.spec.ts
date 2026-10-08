import {
  CHAMPS_BASE,
  CHAMP_BASE_PAR_CLE,
  ConfigBase,
  controlerChampsBase,
  listePossible,
  valeurAuChemin,
  valeursConditionnables,
  verifierConfigBase,
} from './champs-base';
import { ORGANISATIONS_CONTRACTUELLES } from './organisations-contractuelles';

const cfg = (partiel: Partial<ConfigBase> & { cle: string }): ConfigBase => ({
  libelle: null,
  libelleEn: null,
  aide: null,
  obligatoire: null,
  masque: false,
  options: null,
  ...partiel,
});

const ORG = cfg({
  cle: 'contrat_organisationContractuelle',
  options: ORGANISATIONS_CONTRACTUELLES,
});

describe('registre des champs de base', () => {
  it('chaque champ a un nom et un chemin uniques', () => {
    expect(new Set(CHAMPS_BASE.map((c) => c.cle)).size).toBe(
      CHAMPS_BASE.length,
    );
    expect(new Set(CHAMPS_BASE.map((c) => c.chemin)).size).toBe(
      CHAMPS_BASE.length,
    );
  });

  it('protège nom, prénom et statut', () => {
    for (const cle of ['nomComplet', 'prenom', 'statutFonctionnel'])
      expect(CHAMP_BASE_PAR_CLE.get(cle)?.verrouille).toBe(true);
  });

  it('seul un texte libre non protégé peut devenir une liste', () => {
    expect(
      listePossible(
        CHAMP_BASE_PAR_CLE.get('contrat_organisationContractuelle')!,
      ),
    ).toBe(true);
    expect(listePossible(CHAMP_BASE_PAR_CLE.get('sexe')!)).toBe(false);
    expect(listePossible(CHAMP_BASE_PAR_CLE.get('nomComplet')!)).toBe(false);
    expect(listePossible(CHAMP_BASE_PAR_CLE.get('dateNaissance')!)).toBe(false);
  });

  it('lit une valeur à son chemin', () => {
    expect(
      valeurAuChemin(
        { contrat: { typeContrat: 'PERMANENT' } },
        'contrat.typeContrat',
      ),
    ).toBe('PERMANENT');
    expect(valeurAuChemin({}, 'contrat.typeContrat')).toBeUndefined();
    expect(valeurAuChemin({ a: null }, 'a.b')).toBeUndefined();
  });
});

describe('liste des organisations contractuelles', () => {
  it('compte les 17 organisations de la DOSTS et « Autres (à préciser) »', () => {
    expect(ORGANISATIONS_CONTRACTUELLES).toHaveLength(18);
    const autres = ORGANISATIONS_CONTRACTUELLES.at(-1)!;
    expect(autres).toMatchObject({ valeur: 'Autres', precision: true });
    expect(
      ORGANISATIONS_CONTRACTUELLES.filter((o) => o.precision),
    ).toHaveLength(1);
  });

  it('a des codes uniques, lisibles et stables', () => {
    const codes = ORGANISATIONS_CONTRACTUELLES.map((o) => o.valeur);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes).toContain('Plan International Cameroon');
    expect(codes).toContain('GTR / RTG SIDA');
  });
});

describe('réglage d’un champ de base', () => {
  it('refuse de toucher un champ protégé', () => {
    const p = verifierConfigBase(CHAMP_BASE_PAR_CLE.get('nomComplet')!, {
      obligatoire: null,
      masque: true,
      options: null,
    });
    expect(p[0]).toContain('protégé');
  });

  it('refuse une liste sur un champ qui n’est pas un texte libre', () => {
    const p = verifierConfigBase(CHAMP_BASE_PAR_CLE.get('sexe')!, {
      obligatoire: null,
      masque: false,
      options: [{ valeur: 'x', libelle: 'X' }],
    });
    expect(p.join(' ')).toContain('texte libre');
  });

  it("refuse d'exiger une case à cocher", () => {
    const p = verifierConfigBase(
      CHAMP_BASE_PAR_CLE.get('contrat_contractualise')!,
      { obligatoire: true, masque: false, options: null },
    );
    expect(p.join(' ')).toContain('case à cocher');
  });

  it('refuse un champ à la fois masqué et obligatoire, et les valeurs en double', () => {
    const def = CHAMP_BASE_PAR_CLE.get('telephone')!;
    expect(
      verifierConfigBase(def, {
        obligatoire: true,
        masque: true,
        options: null,
      }).join(' '),
    ).toContain('masqué');
    expect(
      verifierConfigBase(def, {
        obligatoire: null,
        masque: false,
        options: [
          { valeur: 'a', libelle: 'A' },
          { valeur: 'a', libelle: 'B' },
        ],
      }).join(' '),
    ).toContain('double');
  });
});

describe('contrôle d’une fiche', () => {
  it('exige un champ obligatoire à la création seulement', () => {
    const tel = cfg({ cle: 'telephone', obligatoire: true });
    expect(controlerChampsBase([tel], {}, true, {})).toEqual([
      { cle: 'telephone', message: 'Champ obligatoire' },
    ]);
    expect(controlerChampsBase([tel], { telephone: '677' }, true, {})).toEqual(
      [],
    );
    expect(controlerChampsBase([tel], {}, false, {})).toEqual([]);
  });

  it('n’exige jamais un champ masqué', () => {
    const tel = cfg({ cle: 'telephone', obligatoire: true, masque: true });
    expect(controlerChampsBase([tel], {}, true, {})).toEqual([]);
  });

  it('accepte « 0 » et « false » pour un nombre ou un booléen obligatoire', () => {
    const enfants = cfg({ cle: 'nombreEnfants', obligatoire: true });
    const motivation = cfg({
      cle: 'contrat_motivationFinanciere',
      obligatoire: true,
    });
    expect(
      controlerChampsBase([enfants], { nombreEnfants: 0 }, true, {}),
    ).toEqual([]);
    expect(
      controlerChampsBase(
        [motivation],
        { contrat: { motivationFinanciere: false } },
        true,
        {},
      ),
    ).toEqual([]);
  });

  it('limite une liste à ses valeurs', () => {
    const ok = controlerChampsBase(
      [ORG],
      { contrat: { organisationContractuelle: 'Jhpiego' } },
      true,
      {},
    );
    expect(ok).toEqual([]);
    const ko = controlerChampsBase(
      [ORG],
      { contrat: { organisationContractuelle: 'Jhpiégo' } },
      true,
      {},
    );
    expect(ko).toEqual([
      {
        cle: 'contrat_organisationContractuelle',
        message: 'Valeur absente de la liste',
      },
    ]);
  });

  it('laisse passer une ancienne saisie libre quand elle n’a pas changé', () => {
    const corps = { contrat: { organisationContractuelle: 'Ancienne saisie' } };
    expect(
      controlerChampsBase([ORG], corps, false, {
        'contrat.organisationContractuelle': 'Ancienne saisie',
      }),
    ).toEqual([]);
    expect(
      controlerChampsBase([ORG], corps, false, {
        'contrat.organisationContractuelle': 'Autre ancienne',
      }),
    ).toHaveLength(1);
  });

  it('exige la précision pour « Autres », et pas pour une autre valeur', () => {
    const sans = controlerChampsBase(
      [ORG],
      { contrat: { organisationContractuelle: 'Autres' } },
      true,
      {},
    );
    expect(sans).toEqual([
      {
        cle: 'contrat_organisationAutrePrecision',
        message: 'Précision obligatoire',
      },
    ]);
    const avec = controlerChampsBase(
      [ORG],
      {
        contrat: {
          organisationContractuelle: 'Autres',
          organisationAutrePrecision: 'ONG locale',
        },
      },
      true,
      {},
    );
    expect(avec).toEqual([]);
    expect(
      controlerChampsBase(
        [ORG],
        { contrat: { organisationContractuelle: 'EGPAF' } },
        true,
        {},
      ),
    ).toEqual([]);
  });

  it('ignore les champs protégés même s’ils figurent dans un réglage', () => {
    expect(
      controlerChampsBase(
        [cfg({ cle: 'nomComplet', obligatoire: true })],
        {},
        true,
        {},
      ),
    ).toEqual([]);
  });
});

describe('champs de base qui commandent un affichage', () => {
  const def = (cle: string) => CHAMP_BASE_PAR_CLE.get(cle)!;

  it('un choix fixe donne ses valeurs, y compris pour un champ protégé', () => {
    expect(valeursConditionnables(def('contrat_typeContrat'))).toEqual([
      'PERMANENT',
      'TEMPORAIRE',
    ]);
    expect(valeursConditionnables(def('sexe'))).toEqual([
      'MASCULIN',
      'FEMININ',
    ]);
    expect(valeursConditionnables(def('statutFonctionnel'))).toContain(
      'DECEDE',
    );
  });

  it('une case à cocher donne vrai et faux', () => {
    expect(valeursConditionnables(def('contrat_contractualise'))).toEqual([
      'true',
      'false',
    ]);
  });

  it('un texte libre ne le peut que s’il est devenu une liste', () => {
    expect(
      valeursConditionnables(def('contrat_organisationContractuelle')),
    ).toBeNull();
    expect(
      valeursConditionnables(def('contrat_organisationContractuelle'), {
        options: [{ valeur: 'Jhpiego', libelle: 'Jhpiego' }],
      }),
    ).toEqual(['Jhpiego']);
  });

  it('une date ou un nombre ne le peut pas', () => {
    expect(valeursConditionnables(def('dateNaissance'))).toBeNull();
    expect(valeursConditionnables(def('nombreEnfants'))).toBeNull();
  });
});
