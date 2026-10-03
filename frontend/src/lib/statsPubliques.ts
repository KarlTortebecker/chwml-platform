import { useEffect, useState } from 'react';
import { api } from './api';

/** Chiffres publics (agrégés, sans donnée nominative) affichés avant connexion. */
export interface StatsPubliques {
  agents: number;
  regions: number;
}

/**
 * Lit les chiffres réels du registre. `null` tant qu'ils ne sont pas connus ou
 * si le serveur est injoignable : mieux vaut n'afficher rien qu'un chiffre faux.
 */
export function useStatsPubliques(): StatsPubliques | null {
  const [stats, setStats] = useState<StatsPubliques | null>(null);
  useEffect(() => {
    let actif = true;
    api
      .get<StatsPubliques>('/public/stats', { skipAuthRedirect: true })
      .then(({ data }) => {
        if (actif) setStats(data);
      })
      .catch(() => {
        if (actif) setStats(null);
      });
    return () => {
      actif = false;
    };
  }, []);
  return stats;
}
