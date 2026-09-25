// Génère les icônes PWA (PNG) sans dépendance : croix blanche sur fond vert CHWML.
// Usage : node scripts/generer-icones.mjs  (les fichiers sont versionnés dans public/icons)
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const VERT = [0x0d, 0x4f, 0x3c, 255];
const BLANC = [255, 255, 255, 255];

const TABLE_CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const o of buf) c = TABLE_CRC[(c ^ o) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

function morceau(type, donnees) {
  const t = Buffer.from(type, 'ascii');
  const longueur = Buffer.alloc(4);
  longueur.writeUInt32BE(donnees.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, donnees])));
  return Buffer.concat([longueur, t, donnees, crc]);
}

/**
 * @param {number} taille  côté en pixels
 * @param {number} echelle part du côté occupée par la croix (0.56 en usage normal, 0.4 pour
 *                         « maskable » : le système peut rogner jusqu'à 20 % sur chaque bord)
 */
function png(taille, echelle) {
  const bras = Math.round(taille * echelle);
  const epaisseur = Math.round(bras * 0.32);
  const debut = Math.round((taille - bras) / 2);
  const milieuDebut = Math.round((taille - epaisseur) / 2);

  const lignes = Buffer.alloc(taille * (taille * 4 + 1));
  for (let y = 0; y < taille; y++) {
    const base = y * (taille * 4 + 1);
    lignes[base] = 0; // filtre « aucun »
    for (let x = 0; x < taille; x++) {
      const dansBarreH = y >= milieuDebut && y < milieuDebut + epaisseur && x >= debut && x < debut + bras;
      const dansBarreV = x >= milieuDebut && x < milieuDebut + epaisseur && y >= debut && y < debut + bras;
      const [r, g, b, a] = dansBarreH || dansBarreV ? BLANC : VERT;
      lignes.set([r, g, b, a], base + 1 + x * 4);
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(taille, 0);
  ihdr.writeUInt32BE(taille, 4);
  ihdr[8] = 8; // profondeur
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    morceau('IHDR', ihdr),
    morceau('IDAT', deflateSync(lignes, { level: 9 })),
    morceau('IEND', Buffer.alloc(0)),
  ]);
}

const dossier = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
mkdirSync(dossier, { recursive: true });
const icones = [
  ['icon-192.png', 192, 0.56],
  ['icon-512.png', 512, 0.56],
  ['icon-maskable-512.png', 512, 0.4],
  ['apple-touch-icon.png', 180, 0.56],
];
for (const [nom, taille, echelle] of icones) {
  writeFileSync(join(dossier, nom), png(taille, echelle));
  console.log('écrit', nom);
}
