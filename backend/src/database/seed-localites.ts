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
  parentAcceptable,
  parentsAttendus,
} from '../geographie/hierarchie';

dotenv.config();

/**
 * Amorçage du référentiel géographique national (§9 section II).
 *
 * Contenu, lu depuis data/ :
 *  - localites-cameroun.csv : 10 régions, 58 départements, 360 arrondissements ;
 *  - districts-aires-sante.csv : 211 districts et 1 922 aires de santé, issus du
 *    shapefile AIRE_SANTE_2024 remis par la DOSTS (tools/geo/convertir-aires-sante.py)
 *    puis de la liste du Dr Wasnyo, qui corrige noms et districts et porte la commune et
 *    la classification de chaque aire (tools/geo/appliquer-liste-dosts.py).
 * Idempotent — le rapprochement se fait sur `codeSource`, rejouer le script ne
 * crée pas de doublon.
 *
 * NB — le découpage sanitaire appartient à la MFL (Master Facility List) : ce
 * fichier de la DOSTS sert de référence en attendant la synchronisation MFL
 * (S16), qui le rapprochera et le corrigera. Les QUARTIERS ne sont pas amorcés
 * (POST /geographie/localites/import-csv).
 *
 * Les codes source des départements (CM-XX-NOM) sont des codes internes
 * lisibles, pas des codes INS officiels : ils servent de clé de rapprochement
 * tant que les identifiants officiels ne sont pas disponibles.
 */

const FICHIERS_CSV = [
  join(__dirname, 'data', 'localites-cameroun.csv'),
  join(__dirname, 'data', 'districts-aires-sante.csv'),
];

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
  commune: string | null;
  classification: string | null;
}

function lireFichier(chemin: string): LigneCsv[] {
  const lignes = lireCsv(readFileSync(chemin, 'utf8'));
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
      commune: valeur('commune') || null,
      classification: valeur('classification') || null,
    });
  }
  return resultat;
}

/** Tous les fichiers fusionnés, parents avant enfants. */
function lireFichiers(): LigneCsv[] {
  return FICHIERS_CSV.flatMap(lireFichier).sort(
    (a, b) => niveauDe(a.type) - niveauDe(b.type),
  );
}

async function seedLocalites(): Promise<void> {
  const repo = ds.getRepository(Localite);
  const parCode = new Map<string, Localite>();
  let crees = 0;
  let misAJour = 0;

  for (const ligne of lireFichiers()) {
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
      if (!parentAcceptable(ligne.type, parent.type)) {
        console.warn(
          `!  ${ligne.codeSource} ignorée : parent de type ${parent.type}, attendu ${parentsAttendus(ligne.type)}`,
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
      existante.commune = ligne.commune;
      existante.classification = ligne.classification;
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
        commune: ligne.commune,
        classification: ligne.classification,
      }),
    );
    parCode.set(ligne.codeSource, creee);
    crees++;
    if (crees <= 20 || crees % 250 === 0) {
      console.log(
        `✓  ${ligne.type.padEnd(12)} ${ligne.nom} (${ligne.codeSource})`,
      );
    }
  }

  console.log(`\n${crees} localité(s) créée(s), ${misAJour} mise(s) à jour.`);
}

async function main(): Promise<void> {
  await ds.initialize();
  console.log(
    '→ Amorçage du référentiel géographique (régions, départements, arrondissements, districts et aires de santé)\n',
  );
  await seedLocalites();
  console.log(
    '\nQuartiers : à charger via POST /geographie/localites/import-csv ;\n' +
      'districts et aires de santé : à rapprocher de la MFL (S16).',
  );
  await ds.destroy();
}

main().catch(async (erreur) => {
  console.error('Échec du seed géographique :', erreur);
  if (ds.isInitialized) await ds.destroy();
  process.exit(1);
});
