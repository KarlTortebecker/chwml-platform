import { useEffect, useState } from 'react';
import { liveQuery } from 'dexie';

/**
 * Résultat d'une requête Dexie, remis à jour à chaque changement de la base
 * (file d'attente, copie locale…). Équivalent minimal de `useLiveQuery` pour ne
 * pas ajouter une dépendance à un seul hook.
 */
export function useLive<T>(requete: () => Promise<T> | T, deps: unknown[], initial: T): T {
  const [valeur, setValeur] = useState<T>(initial);
  useEffect(() => {
    const abonnement = liveQuery(requete).subscribe({
      next: setValeur,
      error: () => undefined,
    });
    return () => abonnement.unsubscribe();
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return valeur;
}
