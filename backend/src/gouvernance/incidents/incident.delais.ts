import { GraviteIncident, StatutIncident } from './incident.entity';

const HEURE_MS = 3_600_000;

/** POS-08 : accusé de réception sous 72 heures ; critique résolu ou transmis sous 72 heures ; standard sous 5 jours. */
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

/**
 * Délais comptés en heures et jours calendaires, comme dans le rapport mensuel de maintenance : le manuel parle
 * d'heures ouvrables pour l'accusé de réception, mais la lecture calendaire est plus stricte et évite toute
 * contestation sur les jours fériés. Transmettre au fournisseur satisfait l'échéance de résolution.
 */
export function etatDelais(
  incident: {
    signaleLe: Date;
    accuseLe: Date | null;
    transmisLe: Date | null;
    resoluLe: Date | null;
    gravite: GraviteIncident | null;
    statut: StatutIncident;
  },
  maintenant: Date = new Date(),
): EtatDelais {
  const debut = new Date(incident.signaleLe).getTime();
  const echeanceAccuse = new Date(debut + DELAI_ACCUSE_H * HEURE_MS);
  const echeanceResolution = incident.gravite
    ? new Date(debut + DELAI_RESOLUTION_H[incident.gravite] * HEURE_MS)
    : null;

  const accuse = incident.accuseLe ? new Date(incident.accuseLe) : null;
  const traite = incident.resoluLe ?? incident.transmisLe;
  const fin = traite ? new Date(traite) : null;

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
