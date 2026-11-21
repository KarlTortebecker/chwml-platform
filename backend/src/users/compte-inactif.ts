/** Nombre de jours sans connexion au-delà duquel un compte actif est signalé à l'administrateur (POS-05). */
export const JOURS_INACTIVITE = 90;

const JOUR_MS = 24 * 60 * 60 * 1000;

/**
 * Un compte actif est « inactif » s'il ne s'est pas connecté depuis plus de 90 jours ; un compte jamais connecté
 * compte depuis sa date de création. Un compte désactivé n'est pas concerné : il est déjà suspendu.
 */
export function estCompteInactif(
  compte: { actif: boolean; derniereConnexion: Date | null; createdAt: Date },
  maintenant: Date = new Date(),
): boolean {
  if (!compte.actif) return false;
  const reference = compte.derniereConnexion ?? compte.createdAt;
  return (
    maintenant.getTime() - new Date(reference).getTime() >
    JOURS_INACTIVITE * JOUR_MS
  );
}
