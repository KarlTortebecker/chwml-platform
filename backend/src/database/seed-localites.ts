import 'reflect-metadata';
import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';
import { readFileSync } from 'fs';
import { join } from 'path';
import { randomUUID } from 'crypto';
import { Localite, TypeLocalite } from '../geographie/entities/localite.entity';
import { lireCsv } from '../geographie/csv.util';
import {
  construireChemin,
  niveauDe,
  typeParentAttendu,
} from '../geographie/hierarchie';

dotenv.config();

/**
 * Amorçage du référentiel géographique national (§9 section II).
 *
 * Contenu : les 10 régions et les 58 départements du Cameroun, lus depuis
 * data/localites-cameroun.csv. Idempotent — le rapprochement se fait sur
 * `codeSource`, rejouer le script ne crée pas de doublon.
 *
 * NB — les DISTRICTS DE SANTÉ, AIRES DE SANTÉ et QUARTIERS ne sont
 * volontairement PAS amorcés ici : ce découpage sanitaire est la propriété de
 * la MFL (Master Facility List) et sera chargé lors de la synchronisation MFL
 * (S16), ou en attendant via POST /geographie/localites/import-csv. Y mettre
 * des valeurs devinées créerait des rattachements faux que l'import MFL
 * n'écraserait pas proprement.
 *
 * Les codes source des départements (CM-XX-NOM) sont des codes internes
 * lisibles, pas des codes INS officiels : ils servent de clé de rapprochement
 * tant que les identifiants officiels ne sont pas disponibles.
 */

const CHEMIN_CSV = join(__dirname, 'data', 'localites-cameroun.csv');

const ds = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities: [Localite],
  synchronize: true,
});

interface LigneCsv {
  type: TypeLocalite;
  nom: string;
  codeSource: string;
  parentCodeSource: string | null;
  validiteDebut: string | null;
}

function lireFichier(): LigneCsv[] {
  const lignes = lireCsv(readFileSync(CHEMIN_CSV, 'utf8'));
  const entete = lignes[0].map((c) => c.trim());
  const idx = (colonne: string) => entete.indexOf(colonne);

  const resultat: LigneCsv[] = [];
  for (let i = 1; i < lignes.length; i++) {
    const cells = lignes[i];
    if (cells.every((c) => c.trim() === '')) continue;
    const valeur = (colonne: string) => (cells[idx(colonne)] ?? '').trim();
    resultat.push({
      type: valeur('type') as TypeLocalite,
      nom: valeur('nom'),
      codeSource: valeur('codeSource'),
      parentCodeSource: valeur('parentCodeSource') || null,
      validiteDebut: valeur('validiteDebut') || null,
    });
  }
  // Parents avant enfants.
  return resultat.sort((a, b) => niveauDe(a.type) - niveauDe(b.type));
}

async function seedLocalites(): Promise<void> {
  const repo = ds.getRepository(Localite);
  const parCode = new Map<string, Localite>();
  let crees = 0;
  let misAJour = 0;

  for (const ligne of lireFichier()) {
    let parent: Localite | null = null;
    if (ligne.parentCodeSource) {
      parent =
        parCode.get(ligne.parentCodeSource) ??
        (await repo.findOne({ where: { codeSource: ligne.parentCodeSource } }));
      if (!parent) {
        console.warn(
          `!  ${ligne.codeSource} ignorée : parent ${ligne.parentCodeSource} introuvable`,
        );
        continue;
      }
      const typeAttendu = typeParentAttendu(ligne.type);
      if (parent.type !== typeAttendu) {
        console.warn(
          `!  ${ligne.codeSource} ignorée : parent de type ${parent.type}, attendu ${typeAttendu}`,
        );
        continue;
      }
    }

    const existante = await repo.findOne({
      where: { codeSource: ligne.codeSource },
    });

    if (existante) {
      existante.nom = ligne.nom;
      existante.type = ligne.type;
      existante.parentId = parent?.id ?? null;
      existante.cheminHierarchique = construireChemin(
        parent?.cheminHierarchique,
        existante.id,
      );
      if (ligne.validiteDebut) existante.validiteDebut = ligne.validiteDebut;
      await repo.save(existante);
      parCode.set(ligne.codeSource, existante);
      misAJour++;
      continue;
    }

    const id = randomUUID();
    const creee = await repo.save(
      repo.create({
        id,
        nom: ligne.nom,
        type: ligne.type,
        codeSource: ligne.codeSource,
        parentId: parent?.id ?? null,
        cheminHierarchique: construireChemin(parent?.cheminHierarchique, id),
        validiteDebut: ligne.validiteDebut,
        validiteFin: null,
      }),
    );
    parCode.set(ligne.codeSource, creee);
    crees++;
    console.log(
      `✓  ${ligne.type.padEnd(12)} ${ligne.nom} (${ligne.codeSource})`,
    );
  }

  console.log(`\n${crees} localité(s) créée(s), ${misAJour} mise(s) à jour.`);
}

async function main(): Promise<void> {
  await ds.initialize();
  console.log(
    '→ Amorçage du référentiel géographique (régions et départements)\n',
  );
  await seedLocalites();
  console.log(
    '\nDistricts de santé, aires de santé et quartiers : à charger depuis la MFL (S16)\n' +
      'ou via POST /geographie/localites/import-csv.',
  );
  await ds.destroy();
}

main().catch(async (erreur) => {
  console.error('Échec du seed géographique :', erreur);
  if (ds.isInitialized) await ds.destroy();
  process.exit(1);
});
