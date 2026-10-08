import 'reflect-metadata';
import { createHash } from 'crypto';
import { execSync } from 'child_process';
import { readFileSync } from 'fs';
import { join } from 'path';
import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';

dotenv.config();

/**
 * Mise à niveau du catalogue (rôles, permissions, menu, référentiels de saisie,
 * géographie) — sans création de compte.
 *
 * Elle n'a de sens qu'APRÈS un changement du catalogue : la rejouer à chaque
 * déploiement réécrirait pour rien (et au détriment des retouches faites depuis
 * l'administration : permissions d'un rôle, nom d'une localité, entrées de
 * menu). On mémorise donc l'empreinte des sources du catalogue appliquée en
 * base, et on ne rejoue que si elle a changé. `--force` rejoue quand même.
 *
 * Les données saisies (fiches, comptes, demandes, audit) ne sont jamais
 * touchées, ni ici ni par les seeds appelés.
 */

const SOURCES = [
  'seed.ts',
  'seed-localites.ts',
  join('data', 'localites-cameroun.csv'),
  join('data', 'districts-aires-sante.csv'),
  join('..', 'formulaire', 'organisations-contractuelles.ts'),
  join('..', 'acces', 'constants', 'permissions.constants.ts'),
];

function empreinteDesSources(): string {
  const h = createHash('sha256');
  for (const fichier of SOURCES) {
    h.update(fichier);
    // Fins de ligne normalisées : le même contenu doit donner la même
    // empreinte sous Windows et sous Linux.
    h.update(
      readFileSync(join(__dirname, fichier), 'utf8').replace(/\r\n/g, '\n'),
    );
  }
  return h.digest('hex');
}

async function main(): Promise<void> {
  const force = process.argv.includes('--force');
  const ds = new DataSource({
    type: 'postgres',
    url: process.env.DATABASE_URL,
  });
  await ds.initialize();
  await ds.query(
    `CREATE TABLE IF NOT EXISTS catalogue_applique (
       id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
       empreinte text NOT NULL,
       appliquee_le timestamptz NOT NULL DEFAULT now()
     )`,
  );
  const [courante] = await ds.query<{ empreinte: string }[]>(
    'SELECT empreinte FROM catalogue_applique WHERE id = 1',
  );
  const empreinte = empreinteDesSources();

  if (!force && courante?.empreinte === empreinte) {
    console.log(
      '✓  catalogue déjà à jour (aucun changement depuis la dernière application) — rien à rejouer',
    );
    await ds.destroy();
    return;
  }

  console.log(
    courante
      ? '→ le catalogue a changé : mise à niveau'
      : '→ première application du catalogue',
  );
  execSync('npm run seed -- --sans-comptes', { stdio: 'inherit' });
  execSync('npm run seed:geo', { stdio: 'inherit' });

  await ds.query(
    `INSERT INTO catalogue_applique (id, empreinte) VALUES (1, $1)
     ON CONFLICT (id) DO UPDATE SET empreinte = EXCLUDED.empreinte, appliquee_le = now()`,
    [empreinte],
  );
  console.log('✓  empreinte du catalogue enregistrée');
  await ds.destroy();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
