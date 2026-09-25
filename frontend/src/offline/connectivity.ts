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
  timeout: 3000,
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

/** Sonde plus rapprochée hors ligne : le retour du réseau doit se voir vite. */
const INTERVALLE_EN_LIGNE_MS = 10_000;
const INTERVALLE_HORS_LIGNE_MS = 3_000;

/** À appeler une fois au démarrage. Renvoie la fonction d'arrêt. */
export function demarrerSurveillanceConnexion(): () => void {
  const surReseauRetrouve = () => void sonder();
  const surReseauPerdu = () => useConnectivite.getState().definir(false);
  const surVisible = () => {
    if (document.visibilityState === 'visible') void sonder();
  };
  // Les navigateurs qui l'exposent signalent un changement de type de réseau
  // (Wi-Fi coupé, passage en 2G…) sans attendre la prochaine sonde.
  const connexion = (navigator as Navigator & { connection?: EventTarget }).connection;

  window.addEventListener('online', surReseauRetrouve);
  window.addEventListener('offline', surReseauPerdu);
  window.addEventListener('focus', surVisible);
  document.addEventListener('visibilitychange', surVisible);
  connexion?.addEventListener('change', surReseauRetrouve);

  let arrete = false;
  let minuteur: ReturnType<typeof setTimeout>;
  const planifier = () => {
    const delai = useConnectivite.getState().enLigne ? INTERVALLE_EN_LIGNE_MS : INTERVALLE_HORS_LIGNE_MS;
    minuteur = setTimeout(async () => {
      if (document.visibilityState === 'visible') await sonder();
      if (!arrete) planifier();
    }, delai);
  };
  void sonder();
  planifier();

  return () => {
    arrete = true;
    window.removeEventListener('online', surReseauRetrouve);
    window.removeEventListener('offline', surReseauPerdu);
    window.removeEventListener('focus', surVisible);
    document.removeEventListener('visibilitychange', surVisible);
    connexion?.removeEventListener('change', surReseauRetrouve);
    clearTimeout(minuteur);
  };
}

/** Erreur axios sans réponse du serveur : réseau coupé, DNS, timeout. */
export function estErreurReseau(err: unknown): boolean {
  const e = err as { isAxiosError?: boolean; response?: unknown; code?: string };
  return !!e?.isAxiosError && !e.response;
}
