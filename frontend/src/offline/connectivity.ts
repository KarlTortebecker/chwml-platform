import axios from 'axios';
import { create } from 'zustand';

/**
 * État de connexion vers le serveur.
 *
 * `navigator.onLine` ne dit que si l'appareil a une interface réseau : derrière
 * un Wi-Fi sans accès Internet, ou un forfait épuisé, il reste `true`. On
 * sonde donc `/health`, et on abaisse l'état dès qu'une requête échoue sans
 * réponse (voir `signalerEchecReseau`, appelé par l'intercepteur axios).
 */

interface EtatConnexion {
  enLigne: boolean;
  derniereSonde: number | null;
  definir: (enLigne: boolean) => void;
}

export const useConnectivite = create<EtatConnexion>((set) => ({
  enLigne: typeof navigator === 'undefined' ? true : navigator.onLine,
  derniereSonde: null,
  definir: (enLigne) => set({ enLigne, derniereSonde: Date.now() }),
}));

export const estEnLigne = () => useConnectivite.getState().enLigne;

/** Client sans intercepteur : la sonde ne doit ni porter de jeton ni déclencher une déconnexion. */
const sonde = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api/v1',
  timeout: 5000,
});

let sondeEnCours: Promise<boolean> | null = null;

/** Interroge le serveur ; met l'état à jour et le renvoie. Appels simultanés fusionnés. */
export function sonder(): Promise<boolean> {
  if (sondeEnCours) return sondeEnCours;
  sondeEnCours = sonde
    .get('/health')
    .then(() => true)
    .catch(() => false)
    .then((ok) => {
      useConnectivite.getState().definir(ok);
      return ok;
    })
    .finally(() => {
      sondeEnCours = null;
    });
  return sondeEnCours;
}

/** Une requête a échoué sans aucune réponse du serveur. */
export function signalerEchecReseau(): void {
  if (useConnectivite.getState().enLigne) useConnectivite.getState().definir(false);
}

/** Succès d'une requête : le serveur répond, on est en ligne. */
export function signalerSucces(): void {
  if (!useConnectivite.getState().enLigne) useConnectivite.getState().definir(true);
}

const INTERVALLE_SONDE_MS = 20_000;

/** À appeler une fois au démarrage. Renvoie la fonction d'arrêt. */
export function demarrerSurveillanceConnexion(): () => void {
  const surReseauRetrouve = () => void sonder();
  const surReseauPerdu = () => useConnectivite.getState().definir(false);
  const surVisible = () => {
    if (document.visibilityState === 'visible') void sonder();
  };

  window.addEventListener('online', surReseauRetrouve);
  window.addEventListener('offline', surReseauPerdu);
  document.addEventListener('visibilitychange', surVisible);
  const minuteur = setInterval(() => {
    if (document.visibilityState === 'visible') void sonder();
  }, INTERVALLE_SONDE_MS);
  void sonder();

  return () => {
    window.removeEventListener('online', surReseauRetrouve);
    window.removeEventListener('offline', surReseauPerdu);
    document.removeEventListener('visibilitychange', surVisible);
    clearInterval(minuteur);
  };
}

/** Erreur axios sans réponse du serveur : réseau coupé, DNS, timeout. */
export function estErreurReseau(err: unknown): boolean {
  const e = err as { isAxiosError?: boolean; response?: unknown; code?: string };
  return !!e?.isAxiosError && !e.response;
}
