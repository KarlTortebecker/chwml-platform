/** Session lue directement dans le stockage : disponible avant le montage de React et sans passer par le store. */

export interface UtilisateurStocke {
  id: string;
  [cle: string]: unknown;
}

export function utilisateurCourant(): UtilisateurStocke | null {
  try {
    const brut = localStorage.getItem('chwml_user');
    if (!brut) return null;
    const u = JSON.parse(brut) as UtilisateurStocke;
    return u?.id ? u : null;
  } catch {
    return null;
  }
}

export const aUnJeton = (): boolean => !!localStorage.getItem('chwml_token');
