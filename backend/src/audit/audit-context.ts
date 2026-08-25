import { AsyncLocalStorage } from 'node:async_hooks';
import { TypeActionAudit } from '../ascp/entities/ascp-audit-log.entity';

interface AuditStore {
  utilisateurId: string | null;
  /**
   * Action métier à journaliser en lieu et place de l'action déduite de
   * l'opération SQL (INSERT → CREATION, UPDATE → MODIFICATION). Voir
   * executerAvecAction().
   */
  actionAscp?: TypeActionAudit | null;
}

/**
 * Propage l'utilisateur courant depuis l'intercepteur HTTP
 * (audit-context.interceptor.ts) jusqu'au subscriber TypeORM
 * (audit.subscriber.ts), qui n'a pas accès à la requête. Pas de dépendance
 * externe (nestjs-cls / cls-hooked) : peu de champs à propager.
 */
const als = new AsyncLocalStorage<AuditStore>();

export function executerAvecUtilisateur<T>(
  utilisateurId: string | null,
  fn: () => T,
): T {
  return als.run({ utilisateurId }, fn);
}

export function utilisateurCourant(): string | null {
  return als.getStore()?.utilisateurId ?? null;
}

/**
 * Qualifie l'action métier d'une mutation pour le journal d'audit ASCp.
 *
 * Le subscriber ne voit que des UPDATE SQL : une validation, un rejet ou un
 * changement de statut y sont indiscernables d'une modification ordinaire et
 * tomberaient tous en MODIFICATION. Le service encapsule donc l'écriture dans
 * `executerAvecAction(TypeActionAudit.VALIDATION, () => ...)`, et le
 * subscriber lit cette surcharge — l'automatisme reste entier, aucun appel
 * d'audit manuel n'est réintroduit dans les services (§10 : « conserver
 * l'historique complet des modifications d'un profil ASC »).
 *
 * L'utilisateur courant déjà présent dans le contexte est conservé : cette
 * surcharge s'imbrique dans le store posé par AuditContextInterceptor.
 */
export function executerAvecAction<T>(action: TypeActionAudit, fn: () => T): T {
  const store = als.getStore();
  return als.run(
    { utilisateurId: store?.utilisateurId ?? null, actionAscp: action },
    fn,
  );
}

export function actionAscpCourante(): TypeActionAudit | null {
  return als.getStore()?.actionAscp ?? null;
}
