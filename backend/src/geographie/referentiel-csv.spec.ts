import { readFileSync } from 'fs';
import { join } from 'path';
import { lireCsv } from './csv.util';
import { TypeLocalite } from './entities/localite.entity';
import { parentAcceptable } from './hierarchie';

/**
 * Garde-fou sur les fichiers d'amorçage du référentiel : un parent manquant ou
 * de mauvais type ferait ignorer la ligne en silence au seed, et deux lignes de
 * même `codeSource` s'écraseraient.
 */
const DOSSIER = join(__dirname, '..', 'database', 'data');

interface Ligne {
  type: TypeLocalite;
  nom: string;
  codeSource: string;
  parent: string;
}

function lire(fichier: string): Ligne[] {
  const [entete, ...lignes] = lireCsv(
    readFileSync(join(DOSSIER, fichier), 'utf8'),
  ).filter((l) => l.some((c) => c.trim() !== ''));
  const col = (nom: string) => entete.indexOf(nom);
  return lignes.map((c) => ({
    type: c[col('type')].trim() as TypeLocalite,
    nom: c[col('nom')],
    codeSource: c[col('codeSource')].trim(),
    parent: c[col('parentCodeSource')].trim(),
  }));
}

describe('fichiers d’amorçage du référentiel géographique', () => {
  const toutes = [
    ...lire('localites-cameroun.csv'),
    ...lire('districts-aires-sante.csv'),
  ];
  const parCode = new Map(toutes.map((l) => [l.codeSource, l]));

  it('ne contient aucun code source en double', () => {
    expect(parCode.size).toBe(toutes.length);
  });

  it('rattache chaque ligne à un parent existant et de type admis', () => {
    const fautes = toutes
      .filter((l) => l.parent)
      .filter((l) => {
        const parent = parCode.get(l.parent);
        return !parent || !parentAcceptable(l.type, parent.type);
      })
      .map((l) => l.codeSource);
    expect(fautes).toEqual([]);
  });

  it('compte les niveaux attendus', () => {
    const nombre = (t: TypeLocalite) =>
      toutes.filter((l) => l.type === t).length;
    expect(nombre(TypeLocalite.REGION)).toBe(10);
    expect(nombre(TypeLocalite.DEPARTEMENT)).toBe(58);
    expect(nombre(TypeLocalite.ARRONDISSEMENT)).toBe(360);
    expect(nombre(TypeLocalite.DISTRICT)).toBe(211);
    expect(nombre(TypeLocalite.AIRE_DE_SANTE)).toBe(1922);
  });

  it('n’a ni nom vide ni retour chariot parasite', () => {
    expect(toutes.filter((l) => !l.nom.trim() || /[\r\n]/.test(l.nom))).toEqual(
      [],
    );
  });
});
