/**
 * Accès aux données du SIG-ASC depuis le LMASC.
 *
 * Le code du Dr Wasnyo lit des fichiers statiques (`/data/...`) par `fetch()`.
 * Intégré au LMASC, il lit les mêmes données par l'API, réservée aux
 * utilisateurs connectés (réunion DOSTS du 09/10/2026) : les couches de
 * couverture portent les effectifs réels du registre, calculés côté serveur
 * pour le périmètre de l'utilisateur ; les données AccessMod sont servies
 * telles que livrées. Seul ce fichier fait le lien : le reste du code du
 * SIG-ASC n'a eu qu'à remplacer `fetch` par `fetchSig`.
 */

const BASE_API = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api/v1';

/** Couches de couverture : un niveau par fichier du livrable d'origine. */
const COUCHES: Record<string, string> = {
  'regions_5km.geojson': 'regions',
  'departements_5km.geojson': 'departements',
  'arrondissements_5km.geojson': 'arrondissements',
  'districts_sante_5km.geojson': 'districts_sante',
  'aires_sante_5km.geojson': 'aires_sante',
};

/** URL de l'API d'une couche de couverture (point d'intégration documenté : GEOJSON_FILES). */
export const urlCouverture = (niveau: string) =>
  `${BASE_API}/geospatial/couverture?niveau=${niveau}`;

/** Chemin d'origine du SIG-ASC (`/data/...`) → URL de l'API du LMASC. */
export function urlSig(chemin: string): string {
  const m = /^\/data\/(.+)$/.exec(chemin);
  if (!m) return chemin;
  const fichier = m[1];
  const niveau = COUCHES[fichier];
  return niveau ? urlCouverture(niveau) : `${BASE_API}/geospatial/ciblage/${fichier}`;
}

/** `fetch` authentifié, même signature : le code du SIG-ASC n'en voit pas la différence. */
export async function fetchSig(chemin: string, init: RequestInit = {}): Promise<Response> {
  const jeton = localStorage.getItem('chwml_token');
  const reponse = await fetch(urlSig(chemin), {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}),
    },
  });
  // Session expirée : même conduite que le reste de l'application.
  if (reponse.status === 401) {
    localStorage.removeItem('chwml_token');
    window.location.href = '/login';
  }
  if (!reponse.ok) throw new Error(`${reponse.status} ${urlSig(chemin)}`);
  return reponse;
}

/**
 * Image servie par l'API (raster de population non couverte) : une balise
 * `<img>` n'envoie pas le jeton, on la télécharge et on en fait une URL locale.
 */
export async function urlImageSig(chemin: string): Promise<string> {
  const reponse = await fetchSig(chemin);
  return URL.createObjectURL(await reponse.blob());
}

/** Image transparente d'un pixel, le temps que le raster arrive. */
export const IMAGE_VIDE =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
