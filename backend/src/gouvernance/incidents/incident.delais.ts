import { GraviteIncident, StatutIncident } from './incident.entity';

const HEURE_MS = 3_600_000;

/** POS-08 : accusé de réception sous 72 heures ; critique résolu ou transmis sous 72 heures ; standard résolu sous 5 jours. */
export const DELAI_ACCUSE_H = 72;
export const DELAI_RESOLUTION_H: Record<GraviteIncident, number> = {
  [GraviteIncident.CRITIQUE]: 72,
  [GraviteIncident.STANDARD]: 5 * 24,
};

export interface EtatDelais {
  echeanceAccuse: Date;
  /** Connue seulement une fois l'incident classé. */
  echeanceResolution: Date | null;
  accuseEnRetard: boolean;
  resolutionEnRetard: boolean;
  enRetard: boolean;
}

interface DatesIncident {
  signaleLe: Date;
  accuseLe: Date | null;
  transmisLe: Date | null;
  resoluLe: Date | null;
  gravite: GraviteIncident | null;
  statut: StatutIncident;
}

/**
 * Date à laquelle l'incident satisfait son échéance de résolution (POS-08), ou null s'il ne la satisfait pas encore :
 * - critique : « résolu ou transmis au fournisseur », la première des deux dates ;
 * - standard : « résolu » seulement, une transmission ne suffit pas ;
 * - non classé : aucune échéance de résolution, donc null.
 */
export function dateTraitement(incident: DatesIncident): Date | null {
  if (incident.gravite === GraviteIncident.STANDARD)
    return incident.resoluLe ? new Date(incident.resoluLe) : null;
  if (incident.gravite === GraviteIncident.CRITIQUE) {
    const dates = [incident.transmisLe, incident.resoluLe]
      .filter((d): d is Date => !!d)
      .map((d) => new Date(d).getTime());
    return dates.length ? new Date(Math.min(...dates)) : null;
  }
  return null;
}

/**
 * Délais comptés en heures et jours calendaires, comme dans le rapport mensuel de maintenance : le manuel parle
 * d'heures ouvrables pour l'accusé de réception, mais la lecture calendaire est plus stricte et évite toute
 * contestation sur les jours fériés.
 */
export function etatDelais(
  incident: DatesIncident,
  maintenant: Date = new Date(),
): EtatDelais {
  const debut = new Date(incident.signaleLe).getTime();
  const echeanceAccuse = new Date(debut + DELAI_ACCUSE_H * HEURE_MS);
  const echeanceResolution = incident.gravite
    ? new Date(debut + DELAI_RESOLUTION_H[incident.gravite] * HEURE_MS)
    : null;

  const accuse = incident.accuseLe ? new Date(incident.accuseLe) : null;
  const fin = dateTraitement(incident);

  const accuseEnRetard = accuse
    ? accuse > echeanceAccuse
    : maintenant > echeanceAccuse;
  const resolutionEnRetard = echeanceResolution
    ? fin
      ? fin > echeanceResolution
      : maintenant > echeanceResolution
    : false;
  return {
    echeanceAccuse,
    echeanceResolution,
    accuseEnRetard,
    resolutionEnRetard,
    enRetard: accuseEnRetard || resolutionEnRetard,
  };
}

/** Référence lisible : INC-2026-0007. */
export const referenceIncident = (numero: number, signaleLe: Date): string =>
  `INC-${new Date(signaleLe).getUTCFullYear()}-${String(numero).padStart(4, '0')}`;
