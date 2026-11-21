/** Délai de traitement d'une fiche à chaque étape de la chaîne de validation : 10 jours ouvrables (POS-01). */
export const JOURS_OUVRABLES_TRAITEMENT = 10;

/**
 * Date avant laquelle une fiche entrée dans son statut actuel est « en retard » : on remonte de `jours` jours
 * ouvrables (lundi à vendredi) depuis `maintenant`. Les jours fériés ne sont pas pris en compte.
 */
export function dateLimiteTraitement(
  maintenant: Date = new Date(),
  jours: number = JOURS_OUVRABLES_TRAITEMENT,
): Date {
  const limite = new Date(maintenant);
  let restants = jours;
  while (restants > 0) {
    limite.setUTCDate(limite.getUTCDate() - 1);
    const jour = limite.getUTCDay();
    if (jour !== 0 && jour !== 6) restants -= 1;
  }
  return limite;
}
