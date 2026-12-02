import * as XLSX from 'xlsx';

type Ligne = Record<string, unknown>;

const estPrimitive = (v: unknown) =>
  v === null || ['string', 'number', 'boolean'].includes(typeof v);

const estTableau = (v: unknown): v is Ligne[] =>
  Array.isArray(v) && v.length > 0 && v.every((l) => l && typeof l === 'object' && Object.values(l).every(estPrimitive));

/**
 * Parcourt les indicateurs : chaque tableau de lignes à plat devient une feuille, et les valeurs isolées (totaux,
 * choix de l'élément cartographié) sont réunies dans une feuille « Valeurs ». Les noms de feuilles reprennent ceux de
 * l'API, que la DOSTS retrouve dans la documentation (31 caractères au plus, limite d'Excel).
 */
export function feuillesIndicateurs(indicateurs: object): { nom: string; lignes: Ligne[] }[] {
  const feuilles: { nom: string; lignes: Ligne[] }[] = [];
  const valeurs: Ligne[] = [];
  const parcourir = (v: unknown, chemin: string[]) => {
    if (estTableau(v)) {
      feuilles.push({ nom: chemin.join('.').slice(-31), lignes: v });
    } else if (Array.isArray(v)) {
      /* tableau vide : rien à exporter */
    } else if (v && typeof v === 'object') {
      for (const [cle, sous] of Object.entries(v)) parcourir(sous, [...chemin, cle]);
    } else if (v !== undefined && v !== null) {
      valeurs.push({ indicateur: chemin.join('.'), valeur: v as never });
    }
  };
  parcourir(indicateurs, []);
  return valeurs.length ? [{ nom: 'Valeurs', lignes: valeurs }, ...feuilles] : feuilles;
}

export function exporterIndicateurs(
  indicateurs: object,
  filtres: Record<string, string | undefined>,
  nomFichier: string,
): void {
  const classeur = XLSX.utils.book_new();
  const utilises = Object.entries(filtres)
    .filter(([, v]) => v)
    .map(([filtre, valeur]) => ({ filtre, valeur }));
  const toutes = [...(utilises.length ? [{ nom: 'Filtres', lignes: utilises }] : []), ...feuillesIndicateurs(indicateurs)];
  for (const { nom, lignes } of toutes)
    XLSX.utils.book_append_sheet(classeur, XLSX.utils.json_to_sheet(lignes), nom);
  XLSX.writeFile(classeur, `${nomFichier}.xlsx`);
}
