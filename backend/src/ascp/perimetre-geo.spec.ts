import { SelectQueryBuilder } from 'typeorm';
import { TypeLocalite } from '../geographie/entities/localite.entity';
import { Ascp } from './entities/ascp.entity';
import {
  EntreePerimetre,
  appliquerPerimetre,
  conditionPerimetre,
  dansPerimetre,
  niveauDeLocalite,
} from './perimetre-geo';

const CENTRE: EntreePerimetre = {
  niveau: 'region',
  nom: 'Centre',
  chemin: 'R1',
};
const BIYEM: EntreePerimetre = {
  niveau: 'district',
  nom: 'Biyem-Assi',
  chemin: 'R1.D1.DI1',
};
const NSAM: EntreePerimetre = { nom: 'Nsam', chemin: 'R1.D1.AR1.Q1' };

function fauxQb() {
  const appels: { sql: string; params?: Record<string, unknown> }[] = [];
  const qb = {
    andWhere(sql: string, params?: Record<string, unknown>) {
      appels.push({ sql, params });
      return qb;
    },
  };
  return { qb: qb as unknown as SelectQueryBuilder<Ascp>, appels };
}

describe('périmètre géographique', () => {
  describe('appliquerPerimetre', () => {
    it('ne restreint rien pour un périmètre national', () => {
      const { qb, appels } = fauxQb();
      appliquerPerimetre(qb, null);
      expect(appels).toHaveLength(0);
    });

    it("n'autorise rien sans affectation exploitable", () => {
      const { qb, appels } = fauxQb();
      appliquerPerimetre(qb, []);
      expect(appels).toEqual([{ sql: '1 = 0', params: undefined }]);
    });

    it('lie toutes les valeurs : ni nom ni chemin ne passent dans le SQL', () => {
      const { qb, appels } = fauxQb();
      appliquerPerimetre(qb, [
        { niveau: 'district', nom: "x'; DROP TABLE ascp;--", chemin: "1'; --" },
      ]);
      expect(appels).toHaveLength(1);
      expect(appels[0].sql).not.toMatch(/DROP|--/);
      expect(Object.values(appels[0].params ?? {})).toEqual([
        "1'; --",
        "1'; --.%",
        "x'; DROP TABLE ascp;--",
      ]);
    });
  });

  describe('conditionPerimetre', () => {
    const cols = { quartier: 'q', niveau: (n: string) => `col_${n}` };
    let n = 0;
    const lier = () => `$${++n}`;

    it('un quartier se rattache par son chemin uniquement (pas de libellé exploitable)', () => {
      n = 0;
      const sql = conditionPerimetre([NSAM], cols, lier);
      expect(sql).toContain('cheminHierarchique');
      expect(sql).not.toContain('col_');
    });

    it('une fiche sans quartierId se rabat sur les libellés', () => {
      n = 0;
      const sql = conditionPerimetre([CENTRE], cols, lier);
      expect(sql).toContain('q IS NULL AND col_region = ');
    });

    it("une entrée qu'on ne sait exprimer d'aucune façon ne donne aucun accès", () => {
      expect(conditionPerimetre([{ nom: 'x' }], cols, lier)).toBe('false');
    });
  });

  describe('dansPerimetre', () => {
    it('accepte tout en périmètre national', () => {
      expect(dansPerimetre({ adresse: { region: 'Ouest' } }, null)).toBe(true);
    });

    it('par chemin : une fiche dont la localité est sous la région du périmètre', () => {
      expect(
        dansPerimetre({ quartierId: 'q', chemin: 'R1.D1.AR1.Q1' }, [CENTRE]),
      ).toBe(true);
      expect(dansPerimetre({ quartierId: 'q', chemin: 'R1' }, [CENTRE])).toBe(
        true,
      );
    });

    it('par chemin : ne confond pas R1 et R12', () => {
      expect(
        dansPerimetre({ quartierId: 'q', chemin: 'R12.D3' }, [CENTRE]),
      ).toBe(false);
    });

    it('par chemin : un périmètre quartier ne couvre que ce quartier', () => {
      expect(
        dansPerimetre({ quartierId: 'q', chemin: 'R1.D1.AR1.Q1' }, [NSAM]),
      ).toBe(true);
      expect(
        dansPerimetre({ quartierId: 'q', chemin: 'R1.D1.AR1.Q2' }, [NSAM]),
      ).toBe(false);
    });

    it('le quartierId fait foi : des libellés concordants ne sauvent pas une localité hors périmètre', () => {
      expect(
        dansPerimetre(
          { quartierId: 'q', chemin: 'R2.D9', adresse: { region: 'Centre' } },
          [CENTRE],
        ),
      ).toBe(false);
    });

    it('un quartierId dont la localité est introuvable est refusé', () => {
      expect(
        dansPerimetre(
          { quartierId: 'q', chemin: null, adresse: { region: 'Centre' } },
          [CENTRE],
        ),
      ).toBe(false);
    });

    it('sans quartierId : libellés, et refus si rien ne correspond ou si la fiche est sans adresse', () => {
      expect(dansPerimetre({ adresse: { region: 'Centre' } }, [CENTRE])).toBe(
        true,
      );
      expect(dansPerimetre({ adresse: { region: 'Ouest' } }, [CENTRE])).toBe(
        false,
      );
      expect(dansPerimetre({ adresse: null }, [CENTRE])).toBe(false);
      expect(dansPerimetre({ adresse: { region: 'Centre' } }, [])).toBe(false);
    });

    it('avec plusieurs affectations, une seule suffit', () => {
      expect(
        dansPerimetre({ quartierId: 'q', chemin: 'R1.D1.DI1.A1' }, [
          { niveau: 'region', nom: 'Ouest', chemin: 'R2' },
          BIYEM,
        ]),
      ).toBe(true);
    });
  });

  it('niveauDeLocalite : pas de niveau pour un quartier', () => {
    expect(niveauDeLocalite(TypeLocalite.REGION)).toBe('region');
    expect(niveauDeLocalite(TypeLocalite.QUARTIER)).toBeUndefined();
  });
});
