import { Injectable } from '@nestjs/common';
import { User } from '../users/entities/user.entity';

/**
 * Point d'extension de la double authentification (proposition technique : MFA activable en option). La solution n'est
 * pas encore choisie (application d'authentification, SMS, e-mail, fournisseur externe) : la connexion appelle déjà
 * cette interface, et l'implémentation par défaut n'exige rien.
 *
 * Pour brancher une solution : implémenter `SecondFacteur`, la déclarer à la place de `AucunSecondFacteur` dans
 * auth.module.ts, et ajouter ce qu'elle demande (colonnes, écran d'enrôlement, réinitialisation par l'administrateur,
 * refus du rejeu d'un code).
 */
export abstract class SecondFacteur {
  /** Ce compte doit-il présenter un second facteur ? */
  abstract requis(utilisateur: User): Promise<boolean>;
  /** Le code saisi est-il juste ? Appelée seulement si `requis` a répondu oui. */
  abstract verifier(utilisateur: User, code: string): Promise<boolean>;
}

@Injectable()
export class AucunSecondFacteur extends SecondFacteur {
  requis(): Promise<boolean> {
    return Promise.resolve(false);
  }

  verifier(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
