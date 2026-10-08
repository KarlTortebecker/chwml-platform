import * as ExcelJS from 'exceljs';
import { lireCsv } from '../../geographie/csv.util';
import {
  COLONNE_OBLIGATOIRE,
  COLONNES,
  LIBELLES_GABARIT,
  Cellule,
  CleColonne,
  ColonnesReconnues,
  LigneAnalysee,
  ValeursLigne,
  analyserLigne,
  reconnaitreColonnes,
} from './import-ascp.format';

/** Au-delà, on suspecte un mauvais fichier ; le registre national compte 30 à 40 000 agents. */
export const LIGNES_MAX = 60_000;

/**
 * Marque d'ordre des octets, construite par code : le caractère est invisible
 * dans un diff et refusé par la règle ESLint no-irregular-whitespace.
 */
export const BOM = String.fromCharCode(0xfeff);

export class FichierIllisible extends Error {}

export interface FichierAnalyse {
  colonnes: ColonnesReconnues;
  lignes: LigneAnalysee[];
}

/**
 * UTF-8 d'abord ; à défaut Windows-1252, encodage des CSV que produit Excel en
 * français (« CSV (séparateur : point-virgule) ») et que lirait mal UTF-8.
 */
export function decoderTexte(tampon: Buffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(tampon);
  } catch {
    return new TextDecoder('windows-1252').decode(tampon);
  }
}

/** Le séparateur le plus fréquent de la ligne d'en-tête : point-virgule, virgule ou tabulation. */
export function detecterSeparateur(contenu: string): string {
  const entete = contenu.replace(BOM, '').split(/\r?\n/, 1)[0] ?? '';
  const compte = (c: string) => entete.split(c).length - 1;
  return [';', ',', '\t'].reduce((a, b) => (compte(b) > compte(a) ? b : a));
}

function valeurDeCellule(v: ExcelJS.CellValue): Cellule {
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return v;
  if (typeof v !== 'object') return v;
  if ('richText' in v) return v.richText.map((p) => p.text).join('');
  if ('result' in v) return valeurDeCellule(v.result);
  if ('text' in v) return String(v.text);
  return null; // erreur de formule (#N/A…)
}

async function lireExcel(tampon: Buffer): Promise<Cellule[][]> {
  const classeur = new ExcelJS.Workbook();
  try {
    await classeur.xlsx.load(tampon as unknown as ExcelJS.Buffer);
  } catch {
    throw new FichierIllisible(
      'Fichier Excel illisible : enregistrer au format .xlsx',
    );
  }
  const feuille = classeur.worksheets[0];
  if (!feuille)
    throw new FichierIllisible('Le classeur ne contient aucune feuille');
  const largeur = feuille.columnCount;
  const lignes: Cellule[][] = [];
  // `numero` d'une ligne = son numéro dans la feuille : on conserve les trous
  // pour que le rapport renvoie à la ligne que voit l'utilisateur dans Excel.
  feuille.eachRow({ includeEmpty: true }, (ligne, numero) => {
    const cellules: Cellule[] = [];
    for (let c = 1; c <= largeur; c++)
      cellules.push(valeurDeCellule(ligne.getCell(c).value));
    lignes[numero - 1] = cellules;
  });
  return lignes;
}

function lireCsvTexte(tampon: Buffer): Cellule[][] {
  const contenu = decoderTexte(tampon);
  return lireCsv(contenu, detecterSeparateur(contenu)).map((l) => l);
}

/**
 * Lit le fichier et en analyse chaque ligne. Lève `FichierIllisible` quand le
 * fichier lui-même est inexploitable (format, colonne « nom » absente, trop de
 * lignes) ; les problèmes propres à une ligne sont rapportés ligne par ligne.
 */
export async function analyserFichier(
  tampon: Buffer,
  nomFichier: string,
): Promise<FichierAnalyse> {
  const extension = nomFichier.toLowerCase().split('.').pop();
  let table: Cellule[][];
  if (extension === 'xlsx') table = await lireExcel(tampon);
  else if (extension === 'csv' || extension === 'txt')
    table = lireCsvTexte(tampon);
  else
    throw new FichierIllisible(
      'Format non supporté : fournir un fichier .csv ou .xlsx',
    );

  const entetes = (table[0] ?? []).map((c) => (c == null ? '' : String(c)));
  const colonnes = reconnaitreColonnes(entetes);
  if (!colonnes.reconnues.includes(COLONNE_OBLIGATOIRE))
    throw new FichierIllisible(
      `Colonne « nom » introuvable. Colonnes reconnues : ${
        colonnes.reconnues.join(', ') || 'aucune'
      }.`,
    );

  const lignes: LigneAnalysee[] = [];
  for (let i = 1; i < table.length; i++) {
    const cellules = table[i];
    if (
      !cellules ||
      cellules.every((c) => c == null || String(c).trim() === '')
    )
      continue;
    if (lignes.length >= LIGNES_MAX)
      throw new FichierIllisible(
        `Fichier trop volumineux : plus de ${LIGNES_MAX} lignes`,
      );
    const valeurs: ValeursLigne = {};
    colonnes.parIndice.forEach((cle, indice) => {
      valeurs[cle] = cellules[indice];
    });
    lignes.push(analyserLigne(i + 1, valeurs));
  }
  return { colonnes, lignes };
}

/** Gabarit à remplir : en-têtes canoniques et une ligne d'exemple. */
export function gabaritCsv(): string {
  const cles = Object.keys(COLONNES) as CleColonne[];
  const exemple: Record<string, string> = {
    referenceExterne: 'EXEMPLE-0001',
    nomComplet: 'MBARGA',
    prenom: 'Jeanne',
    sexe: 'F',
    dateNaissance: '14/03/1985',
    telephone: '677000000',
    statutFonctionnel: 'Actif',
    region: 'Centre',
    district: 'Akonolinga',
    aireSante: 'Abem',
    categorie: 'ASCP',
    anneeDebut: '2019',
  };
  const entetes = cles.map((c) => LIBELLES_GABARIT[c]);
  const ligne = cles.map((c) => exemple[c] ?? '');
  return `${BOM}${entetes.join(';')}\r\n${ligne.join(';')}\r\n`;
}
