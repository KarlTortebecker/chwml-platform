import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { AuthenticatedUser } from '../acces/types/authenticated-user.type';
import { executerAvecUtilisateur } from './audit-context';

/**
 * Premier intercepteur global du backend : place l'id de l'utilisateur
 * authentifié dans l'AsyncLocalStorage d'audit pour toute la durée de la
 * requête, afin que AuditSubscriber (qui s'exécute au niveau TypeORM, hors
 * contexte HTTP) sache qui a déclenché la mutation. Enregistré dans main.ts,
 * pas via APP_INTERCEPTOR — même style que ValidationPipe (app.useGlobalPipes).
 */
@Injectable()
export class AuditContextInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context
      .switchToHttp()
      .getRequest<{ user?: AuthenticatedUser }>();
    return executerAvecUtilisateur(request.user?.id ?? null, () =>
      next.handle(),
    );
  }
}
