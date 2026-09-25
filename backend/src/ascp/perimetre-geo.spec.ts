import { Brackets, SelectQueryBuilder } from 'typeorm';
import { TypeLocalite } from '../geographie/entities/localite.entity';
import { Ascp } from './entities/ascp.entity';
import {
  appliquerPerimetre,
  ficheDansPerimetre,
  niveauDeLocalite,
  PerimetreGeo,
} from './perimetre-geo';

/** Faux constructeur de requête : garde les conditions posées, sans base de données. */
function fauxQb() {
  const conditions: { sql: string; params?: Record<string, unknown> }[] = [];
  const qb = {
    andWhere(cond: string | Brackets, params?: Record<string, unknown>) {
      if (typeof cond === 'string') {
        conditions.push({ sql: cond, params });
      } else {
        const interne = fauxQb();
        (cond as unknown as { whereFactory: (q: unknown) => void }).whereFactory(
          { ...interne.qb, where: interne.qb.orWhere },
        );
        conditions.push({
          sql: `(${interne.conditions.map((c) => c.sql).join(' OR ')})`,
          params: Object.assign({}, ...interne.conditions.map((c) => c.params)),
        });
      }
      return qb;
    },
    orWhere(cond: string, params?: Record<string, unknown>) {
      conditions.push({ sql: cond, params });
      return qb;
    },
  };
  return { qb: qb as unknown as SelectQueryBuilder<Ascp>, conditions };
}

describe('périmètre géographique de lecture', () => {
  describe('appliquerPerimetre', () => {
    it('ne restreint rien pour un périmètre national', () => {
      const { qb, conditions } = fauxQb();
      appliquerPerimetre(qb, null);
      expect(conditions).toHaveLength(0);
    });

    it("n'autorise rien quand aucune affectation n'est exploitable", () => {
      const { qb, conditions } = fauxQb();
      appliquerPerimetre(qb, []);
      expect(conditions).toEqual([{ sql: '1 = 0', params: undefined }]);
    });

    it('combine les affectations en OU, avec des paramètres liés', () => {
      const { qb, conditions } = fauxQb();
      const perimetre: PerimetreGeo = [
        { niveau: 'region', nom: 'Centre' },
        { niveau: 'district', nom: "Nkolndongo'; DROP TABLE ascp;--" },
      ];
      appliquerPerimetre(qb, perimetre);
      expect(conditions).toHaveLength(1);
      expect(conditions[0].sql).toBe(
        '(a.adresse.region = :perimetre_0 OR a.adresse.district = :perimetre_1)',
      );
      // La valeur n'atteint jamais le SQL sous forme de texte.
      expect(conditions[0].sql).not.toContain('DROP');
      expect(conditions[0].params).toEqual({
        perimetre_0: 'Centre',
        perimetre_1: "Nkolndongo'; DROP TABLE ascp;--",
      });
    });
  });

  describe('ficheDansPerimetre', () => {
    const adresse = { region: 'Centre', district: 'Biyem-Assi' };

    it('accepte tout en périmètre national', () => {
      expect(ficheDansPerimetre(adresse, null)).toBe(true);
      expect(ficheDansPerimetre(undefined, null)).toBe(true);
    });

    it('accepte une fiche de la région du périmètre', () => {
      expect(ficheDansPerimetre(adresse, [{ niveau: 'region', nom: 'Centre' }])).toBe(true);
    });

    it("refuse une fiche d'une autre région", () => {
      expect(ficheDansPerimetre(adresse, [{ niveau: 'region', nom: 'Ouest' }])).toBe(false);
    });

    it('refuse une fiche sans adresse dès que le périmètre est borné', () => {
      expect(ficheDansPerimetre(undefined, [{ niveau: 'region', nom: 'Centre' }])).toBe(false);
    });

    it('refuse tout avec un périmètre vide', () => {
      expect(ficheDansPerimetre(adresse, [])).toBe(false);
    });
  });

  describe('niveauDeLocalite', () => {
    it('fait correspondre les types de localité aux niveaux de la fiche', () => {
      expect(niveauDeLocalite(TypeLocalite.REGION)).toBe('region');
      expect(niveauDeLocalite(TypeLocalite.AIRE_DE_SANTE)).toBe('aireSante');
    });

    it("ne sait pas restreindre à un quartier (texte libre sur la fiche)", () => {
      expect(niveauDeLocalite(TypeLocalite.QUARTIER)).toBeUndefined();
    });
  });
});
