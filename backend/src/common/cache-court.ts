/**
 * Cache en mémoire à durée de vie courte, pour les indicateurs agrégés que beaucoup d'utilisateurs affichent en même
 * temps (tableaux de bord). Deux effets : une valeur calculée est resservie pendant `dureeMs`, et des demandes
 * simultanées de la même valeur partagent un seul calcul au lieu d'en lancer cent.
 *
 * shortcut: cache propre à chaque instance de l'API, sans invalidation (une fiche validée apparaît au plus `dureeMs`
 * plus tard) ; à remplacer par Redis si l'API tourne en plusieurs exemplaires et que cet écart gêne.
 */
export class CacheCourt<T> {
  private readonly entrees = new Map<
    string,
    { valeur: Promise<T>; expireLe: number }
  >();

  constructor(
    private readonly dureeMs: number,
    private readonly tailleMax = 500,
  ) {}

  async obtenir(cle: string, calcul: () => Promise<T>): Promise<T> {
    const maintenant = Date.now();
    const existante = this.entrees.get(cle);
    if (existante && existante.expireLe > maintenant) return existante.valeur;

    const valeur = calcul();
    this.entrees.set(cle, { valeur, expireLe: maintenant + this.dureeMs });
    // Un échec ne reste pas en cache : la demande suivante recalcule.
    valeur.catch(() => {
      if (this.entrees.get(cle)?.valeur === valeur) this.entrees.delete(cle);
    });
    if (this.entrees.size > this.tailleMax) {
      for (const [k, e] of this.entrees) {
        if (e.expireLe <= maintenant || this.entrees.size > this.tailleMax)
          this.entrees.delete(k);
        if (this.entrees.size <= this.tailleMax) break;
      }
    }
    return valeur;
  }
}
