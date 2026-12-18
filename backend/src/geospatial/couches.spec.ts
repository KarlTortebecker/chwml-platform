import { readFileSync } from 'fs';
import { join } from 'path';
import { Couche, NIVEAUX, remplirCouche } from './couverture';

/**
 * Les couches du SIG-ASC livrées par le Dr Wasnyo portent des effectifs qui ne
 * viennent pas du registre : tools/geo/preparer-couches-sig.mjs les retire, le
 * service les recalcule. Ce test garde la porte fermée si une couche est
 * remplacée sans passer par l'outil.
 */
const CALCULES =
  /^(EFF_|PCT_INACT$|RATIO_|CLASSE_CVG$|NB_AIRES$|NB_AIRES_|TAUX_COUVERTURE$|POP_TOT$|STATUT_SRC$|match_quality)/;

const lire = (niveau: string) =>
  JSON.parse(
    readFileSync(join(__dirname, 'couches', `${niveau}_5km.json`), 'utf8'),
  ) as {
    features: { geometry: unknown; properties: Record<string, unknown> }[];
  };

describe('couches du SIG-ASC', () => {
  it.each(NIVEAUX)('%s : aucun effectif ni indicateur dérivé', (niveau) => {
    const couche = lire(niveau);
    expect(couche.features.length).toBeGreaterThan(0);
    const restes = new Set<string>();
    for (const f of couche.features)
      for (const cle of Object.keys(f.properties))
        if (CALCULES.test(cle)) restes.add(cle);
    expect([...restes]).toEqual([]);
  });

  it('aires de santé : milieu de résidence (norme applicable) conservé', () => {
    const milieux = new Set(
      lire('aires_sante').features.map((f) => f.properties.Categorie_AS),
    );
    expect([...milieux].sort()).toEqual(
      expect.arrayContaining(['Rurale', 'Urbaine']),
    );
  });

  it('aires de santé : code, nom, district et population de référence conservés', () => {
    const { features } = lire('aires_sante');
    for (const f of features) {
      expect(f.properties.Code_AS).toBeTruthy();
      expect(f.properties.Nom_AS).toBeTruthy();
      expect(f.properties.District_S).toBeTruthy();
      expect(typeof f.properties.popTotal).toBe('number');
    }
  });

  it.each(NIVEAUX)(
    '%s : les champs du contrat, dont EFF_OTH_A, sont calculés depuis le registre',
    (niveau) => {
      const aires = lire('aires_sante') as unknown as Couche;
      const couche = lire(niveau) as unknown as Couche;
      const { couche: remplie } = remplirCouche(niveau, couche, aires, [], {
        districts: new Map(),
        aires: new Map(),
      });
      for (const f of remplie.features) {
        expect(f.properties.EFF_TOT_A).toBe(0);
        expect(f.properties.EFF_OTH_A).toBe(0);
        expect(f.properties.EFF_TOT_I).toBe(0);
        // Rien n'est documenté : jamais de zéro à la place d'une valeur manquante.
        expect(f.properties.CLASSE_CVG).toBe('donnee_manquante');
      }
    },
  );
});
