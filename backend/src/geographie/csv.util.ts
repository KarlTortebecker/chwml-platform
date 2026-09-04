/**
 * Lecteur CSV minimal (RFC 4180 : guillemets, guillemet doublé, séparateur et
 * saut de ligne à l'intérieur d'un champ quoté). Écrit à la main plutôt
 * qu'ajouté en dépendance : l'import du référentiel géographique est le seul
 * consommateur et le format attendu est fixé par le cahier des charges.
 *
 * Retourne le tableau des lignes, chaque ligne étant un tableau de cellules.
 * La première ligne est l'en-tête, à la charge de l'appelant.
 */

/**
 * Marque d'ordre des octets (U+FEFF) ajoutée par Excel en tête de fichier ;
 * laissée en place, elle fausserait le nom de la première colonne d'en-tête.
 * Construite par code plutôt qu'écrite en clair : le caractère est invisible
 * dans les diffs et refusé par la règle ESLint no-irregular-whitespace.
 */
const BOM_UTF8 = String.fromCharCode(0xfeff);

export function lireCsv(contenu: string, separateur = ','): string[][] {
  const texte = contenu.startsWith(BOM_UTF8) ? contenu.slice(1) : contenu;

  const lignes: string[][] = [];
  let ligne: string[] = [];
  let cellule = '';
  let dansGuillemets = false;

  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];

    if (dansGuillemets) {
      if (c === '"') {
        if (texte[i + 1] === '"') {
          cellule += '"';
          i++;
        } else {
          dansGuillemets = false;
        }
      } else {
        cellule += c;
      }
      continue;
    }

    if (c === '"') {
      dansGuillemets = true;
    } else if (c === separateur) {
      ligne.push(cellule);
      cellule = '';
    } else if (c === '\n') {
      ligne.push(cellule);
      lignes.push(ligne);
      ligne = [];
      cellule = '';
    } else if (c !== '\r') {
      cellule += c;
    }
  }

  if (cellule !== '' || ligne.length > 0) {
    ligne.push(cellule);
    lignes.push(ligne);
  }

  return lignes;
}
