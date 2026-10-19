// Prépare les couches du WebGIS du Dr Wasnyo (SIG-ASC, DOSTS) pour le module
// géospatial du LMASC.
//
//   node tools/geo/preparer-couches-sig.mjs <dossier public/data du SIG-ASC>
//
// Les couches livrées portent des effectifs d'ASC FICTIFS (EFF_*, PCT_INACT,
// RATIO_*, CLASSE_CVG, NB_AIRES) : ils sont retirés, le LMASC les recalcule à
// chaque requête depuis le registre. Restent la géométrie, les noms et codes,
// la population de référence (WorldPop) et les résultats AccessMod.
// Les coordonnées sont arrondies à 5 décimales (~1 m), sans effet visible sur
// des contours déjà simplifiés à 5 km, pour alléger les fichiers.
//
// Sortie : backend/src/geospatial/couches/ (copiée dans dist par nest-cli).
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = process.argv[2];
if (!source) {
  console.error('Usage : node tools/geo/preparer-couches-sig.mjs <dossier public/data du SIG-ASC>');
  process.exit(1);
}
const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const cible = join(racine, 'backend', 'src', 'geospatial', 'couches');
mkdirSync(cible, { recursive: true });

const CALCULES = /^(EFF_|PCT_INACT$|RATIO_|CLASSE_CVG$|NB_AIRES$)/;

const arrondir = (coords) =>
  typeof coords[0] === 'number'
    ? coords.map((v) => Math.round(v * 1e5) / 1e5)
    : coords.map(arrondir);

const COUCHES = [
  'regions_5km.geojson',
  'departements_5km.geojson',
  'arrondissements_5km.geojson',
  'districts_sante_5km.geojson',
  'aires_sante_5km.geojson',
];
for (const nom of COUCHES) {
  const couche = JSON.parse(readFileSync(join(source, nom), 'utf8'));
  for (const f of couche.features) {
    for (const cle of Object.keys(f.properties))
      if (CALCULES.test(cle)) delete f.properties[cle];
    f.geometry.coordinates = arrondir(f.geometry.coordinates);
  }
  const sortie = join(cible, nom.replace('.geojson', '.json'));
  writeFileSync(sortie, JSON.stringify(couche));
  console.log(`✓ ${nom} : ${couche.features.length} entités`);
}

// Résultats AccessMod et raster de population non couverte : repris tels quels.
for (const nom of [
  'nation_5km.json',
  'Access5km_nation.json',
  'Access5km_region.json',
  'Access5km_departement.json',
  'Access5km_arrondissement.json',
  'Access5km_districts_sante.json',
  'Access5km_aires_sante.json',
  'pop_uncovered_raster.json',
  'pop_uncovered_raster.png',
]) {
  copyFileSync(join(source, nom), join(cible, nom));
  console.log(`✓ ${nom}`);
}
