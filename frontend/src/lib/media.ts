/**
 * URL affichable d'un fichier servi par l'API (photos : `/uploads/...`).
 *
 * Dans le navigateur, le chemin relatif reste valable (même origine que
 * l'interface). Dans l'APK, l'interface est servie depuis la machine elle-même :
 * un chemin relatif viserait l'appareil, il faut donc l'origine du serveur, que
 * l'on déduit de VITE_API_URL.
 */
export function urlMedia(chemin: string | null | undefined): string | undefined {
  if (!chemin) return undefined;
  if (/^(https?:|blob:|data:)/.test(chemin)) return chemin;
  const api = import.meta.env.VITE_API_URL as string | undefined;
  if (!api || !/^https?:/.test(api)) return chemin;
  return new URL(api).origin + (chemin.startsWith('/') ? chemin : `/${chemin}`);
}
