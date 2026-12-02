import {
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { I18nContext } from 'nestjs-i18n';

const CLE_PROVISOIRE = 'permisAvecMotDePasseProvisoire';

/** Route restant accessible tant que le mot de passe provisoire n'a pas été changé. */
export const PermisAvecMotDePasseProvisoire = () =>
  SetMetadata(CLE_PROVISOIRE, true);

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (!(await super.canActivate(context))) return false;
    const { user } = context
      .switchToHttp()
      .getRequest<{ user?: { mustChangePassword?: boolean } }>();
    if (
      // Échoue fermé : un état de compte inconnu n'ouvre pas l'accès.
      user?.mustChangePassword !== false &&
      !Reflect.getMetadata(CLE_PROVISOIRE, context.getHandler())
    )
      throw new ForbiddenException({
        statusCode: 403,
        codeErreur: 'MOT_DE_PASSE_A_CHANGER',
        message:
          I18nContext.current()?.t('auth.passwordChangeRequired') ??
          'Changez votre mot de passe provisoire avant de continuer',
      });
    return true;
  }
}
