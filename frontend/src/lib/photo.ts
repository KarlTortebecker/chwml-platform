import { useEffect, useState } from 'react';
import { api } from './api';

const PREFIXE = '/uploads/ascp-photos/';

/**
 * Photo d'un agent prête pour une balise <img>. Le serveur ne la sert qu'à un utilisateur connecté qui peut lire la
 * fiche : une balise <img> ne peut pas envoyer le jeton, la photo est donc téléchargée avec lui puis affichée à partir
 * d'une adresse locale. Les adresses `blob:` (aperçu d'une photo qu'on vient de choisir) passent telles quelles.
 */
export function usePhoto(url?: string | null): string | undefined {
  const [affichable, setAffichable] = useState<string | undefined>();

  useEffect(() => {
    if (!url) {
      setAffichable(undefined);
      return;
    }
    if (!new RegExp(`^${PREFIXE}[0-9a-f-]{36}\\.(jpe?g|png|webp)$`, 'i').test(url)) {
      setAffichable(url.startsWith('blob:') ? url : undefined);
      return;
    }
    let actif = true;
    let objet: string | undefined;
    api
      .get<Blob>(`/ascp/photos/${url.slice(PREFIXE.length)}`, { responseType: 'blob' })
      .then(({ data }) => {
        if (!actif) return;
        objet = URL.createObjectURL(data);
        setAffichable(objet);
      })
      .catch(() => actif && setAffichable(undefined));
    return () => {
      actif = false;
      if (objet) URL.revokeObjectURL(objet);
    };
  }, [url]);

  return affichable;
}
