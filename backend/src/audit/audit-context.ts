import { AsyncLocalStorage } from 'node:async_hooks';

interface AuditStore {
  utilisateurId: string | null;
}

/**
 * Propage l'utilisateur courant depuis l'intercepteur HTTP
 * (audit-context.interceptor.ts) jusqu'au subscriber TypeORM
 * (audit.subscriber.ts), qui n'a pas accès à la requête. Pas de dépendance
 * externe (nestjs-cls / cls-hooked) : un seul champ à propager.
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
