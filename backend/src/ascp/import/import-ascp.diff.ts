import type { Ascp } from '../entities/ascp.entity';
import type { FicheImportee } from './import-ascp.format';

/**
 * Ce qu'un import changerait réellement sur une fiche existante.
 *
 * Rejouer le même fichier (ou la version finale, presque identique au test) ne
 * doit écrire que ce qui diffère : sans cela, chaque rejeu réécrirait des
 * dizaines de milliers de fiches et gonflerait le journal d'audit de
 * « modifications » qui ne modifient rien.
 */

export interface Modifications {
  champs: Record<string, unknown>;
  adresse?: Record<string, string>;
  categories?: NonNullable<FicheImportee['categories']>;
  referenceExterne?: string;
}

const CLES_ADRESSE = [
  'region',
  'departement',
  'district',
  'arrondissement',
  'commune',
  'aireSante',
  'quartierDomicile',
] as const;

function memeValeur(a: unknown, b: unknown): boolean {
  return (a ?? null) === (b ?? null);
}

function signature(
  categories:
    | {
        type: string;
        anneeDebut?: string | null;
        precisionAutre?: string | null;
      }[]
    | undefined,
): string {
  return (categories ?? [])
    .map((c) => `${c.type}|${c.anneeDebut ?? ''}|${c.precisionAutre ?? ''}`)
    .sort()
    .join(';');
}

/** `null` : rien ne change. */
export function modificationsPour(
  existante: Ascp & { categories?: Ascp['categories'] },
  champs: Record<string, unknown>,
  adresse: Record<string, string> | undefined,
  categories: FicheImportee['categories'],
  referenceExterne: string | undefined,
): Modifications | null {
  const diff: Modifications = { champs: {} };
  let change = false;

  for (const [cle, valeur] of Object.entries(champs)) {
    if (
      !memeValeur(
        (existante as unknown as Record<string, unknown>)[cle],
        valeur,
      )
    ) {
      diff.champs[cle] = valeur;
      change = true;
    }
  }

  if (adresse) {
    const modifiee: Record<string, string> = {};
    for (const cle of CLES_ADRESSE) {
      const valeur = adresse[cle];
      if (valeur === undefined) continue;
      if (!memeValeur(existante.adresse?.[cle], valeur)) modifiee[cle] = valeur;
    }
    if (Object.keys(modifiee).length) {
      diff.adresse = modifiee;
      change = true;
    }
  }

  if (
    categories &&
    signature(categories) !==
      signature(
        existante.categories?.map((c) => ({
          type: c.type,
          anneeDebut: c.anneeDebut,
          precisionAutre: c.precisionAutre,
        })),
      )
  ) {
    diff.categories = categories;
    change = true;
  }

  if (referenceExterne && existante.referenceExterne !== referenceExterne) {
    diff.referenceExterne = referenceExterne;
    change = true;
  }

  return change ? diff : null;
}
