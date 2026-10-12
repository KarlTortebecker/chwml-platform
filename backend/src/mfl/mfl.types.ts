/**
 * Formats d'échange avec la MFL (Fassi), d'après le manuel « Interopérabilité avec la
 * MFL » v2.0 du 21/04/2026. Les clés sont lues sans tenir compte de la casse du
 * premier caractère (`Id` / `id`) : le manuel montre du PascalCase en DHIS2 et du
 * camelCase en FHIR, et rien n'a été vérifié contre une MFL réelle.
 */

export interface MflConfig {
  /** Adresse de l'OpenHIM, sans barre finale (ex. https://openhim.minsante.cm:4443). */
  baseUrl: string;
  openhimUser: string;
  openhimPassword: string;
  mflUser: string;
  mflPassword: string;
  /** Le login observé met 7 s à répondre : le délai par défaut est large. */
  timeoutMs: number;
  /** Filtre `StatutValidation` : seules les FOSA validées font foi. Vide = toutes. */
  statutValidation: string;
}

export interface MflLoginReponse {
  token: string;
  username?: string;
  tenants?: { code?: string; nom?: string; readOnlyValue?: boolean }[];
  urls?: string[];
  roles?: { name?: string }[];
}

export interface FiltresExport {
  idRegion?: string;
  idDistrict?: string;
  idAireSante?: string;
  statutValidation?: string;
  /** Création ou modification depuis cette date (ISO 8601) : levier de la synchro incrémentale. */
  patchDate?: string;
}

/** Unité d'organisation DHIS2 telle que renvoyée par `/fosas/exporter/dhis`, normalisée. */
export interface UniteMfl {
  id: string;
  nom: string;
  code: string | null;
  parentId: string | null;
  ouverture: string | null;
  attributs: Record<string, string>;
}

/** Une FOSA lue dans l'export, avec la chaîne hiérarchique reconstituée. */
export interface FosaMfl {
  id: string;
  code: string | null;
  guid: string | null;
  nom: string;
  type: string | null;
  statut: string | null;
  categorie: string | null;
  tutelle: string | null;
  fonctionnelle: string | null;
  localisation: string | null;
  legalite: string | null;
  suspension: string | null;
  validation: string | null;
  parentId: string | null;
  /** Noms, du plus haut au plus bas ; `null` quand le niveau manque dans l'export. */
  chaine: ChaineMfl;
  /** La chaîne est complète jusqu'à la région (faux sur un export partiel, `PatchDate`). */
  chaineComplete: boolean;
}

export interface ChaineMfl {
  region: string | null;
  departement: string | null;
  district: string | null;
  commune: string | null;
  aire: string | null;
}

export type NiveauMfl = keyof ChaineMfl;

/** Identifiants des attributs DHIS2 relevés dans le manuel ; remplaçables par `MFL_ATTRIBUTS_JSON`. */
export const ATTRIBUTS_PAR_DEFAUT = {
  statut: 'aT1Statut01',
  categorie: 'bU2Catego01',
  tutelle: 'cV3Tutell01',
  type: 'dW4TypeFos1',
  fonctionnelle: 'eX5EstFonc1',
  localisation: 'z9OtshCELds',
  legalite: 'fY6Legali01',
  suspension: 'gZ7Suspen01',
  validation: 'hA8StatVal1',
  guid: 'Iruyd7Mfl03',
} as const;

export type NomAttribut = keyof typeof ATTRIBUTS_PAR_DEFAUT;

export class MflError extends Error {
  constructor(
    readonly code:
      | 'CONFIGURATION'
      | 'AUTH_OPENHIM'
      | 'AUTH_MFL'
      | 'HTTP'
      | 'DELAI'
      | 'RESEAU'
      | 'FORMAT',
    message: string,
    readonly statut?: number,
  ) {
    super(message);
    this.name = 'MflError';
  }
}
