import { Injectable } from '@nestjs/common';

/**
 * Limiteur de tentatives de connexion, en mémoire (une seule instance de l'API). Compte les ÉCHECS par clé
 * (compte, adresse) sur une fenêtre glissante ; une connexion réussie remet le compteur du compte à zéro.
 * Un redémarrage de l'API remet tous les compteurs à zéro : c'est un frein aux essais répétés de mots de passe,
 * pas une défense contre un attaquant disposant de nombreuses adresses.
 */
@Injectable()
export class LimiteTentatives {
  static readonly FENETRE_MS = 15 * 60 * 1000;
  private readonly echecs = new Map<string, number[]>();

  private recents(cle: string, maintenant: number): number[] {
    const recents = (this.echecs.get(cle) ?? []).filter(
      (t) => maintenant - t < LimiteTentatives.FENETRE_MS,
    );
    if (recents.length) this.echecs.set(cle, recents);
    else this.echecs.delete(cle);
    return recents;
  }

  /** true si la clé a déjà `max` échecs dans la fenêtre. */
  bloque(cle: string, max: number, maintenant = Date.now()): boolean {
    return this.recents(cle, maintenant).length >= max;
  }

  echec(cle: string, maintenant = Date.now()): void {
    this.echecs.set(cle, [...this.recents(cle, maintenant), maintenant]);
  }

  /** Retire la dernière tentative comptée d'avance (connexion réussie). */
  liberer(cle: string): void {
    const t = this.echecs.get(cle);
    if (t?.length) t.pop();
  }

  effacer(cle: string): void {
    this.echecs.delete(cle);
  }
}
