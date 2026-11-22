import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { I18nService, I18nContext } from 'nestjs-i18n';
import * as bcrypt from 'bcryptjs';
import { UsersService } from '../users/users.service';
import { AccesService } from '../acces/acces.service';
import { LoginDto } from './dto/login.dto';
import { LimiteTentatives } from './limite-tentatives';

/** Échecs tolérés sur 15 minutes : par compte, puis par adresse (un bureau entier partage souvent la sienne). */
const ECHECS_MAX_PAR_COMPTE = 10;
const ECHECS_MAX_PAR_ADRESSE = 60;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly usersService: UsersService,
    private readonly accesService: AccesService,
    private readonly jwtService: JwtService,
    private readonly i18n: I18nService,
    private readonly limite: LimiteTentatives,
  ) {}

  async login(dto: LoginDto, adresse = 'inconnue') {
    const lang = I18nContext.current()?.lang;
    const cleCompte = `compte:${dto.email.trim().toLowerCase()}`;
    const cleAdresse = `adresse:${adresse}`;
    if (
      this.limite.bloque(cleCompte, ECHECS_MAX_PAR_COMPTE) ||
      this.limite.bloque(cleAdresse, ECHECS_MAX_PAR_ADRESSE)
    )
      throw new HttpException(
        this.i18n.t('auth.tooManyAttempts', { lang }),
        HttpStatus.TOO_MANY_REQUESTS,
      );

    const echec = () => {
      this.limite.echec(cleCompte);
      this.limite.echec(cleAdresse);
      return new UnauthorizedException(
        this.i18n.t('auth.invalidCredentials', { lang }),
      );
    };
    const user = await this.usersService.findByEmail(dto.email);
    if (!user || !user.actif) throw echec();

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) throw echec();
    this.limite.effacer(cleCompte);
    // Une panne d'écriture de la date de connexion ne doit pas empêcher l'utilisateur de se connecter.
    await this.usersService
      .enregistrerConnexion(user.id)
      .catch((e: unknown) =>
        this.logger.warn(`Dernière connexion non enregistrée : ${String(e)}`),
      );

    // Le JWT ne porte que l'identité (sub/email) — les rôles/permissions
    // sont résolus à chaque requête par JwtStrategy, pas figés ici.
    const payload = { sub: user.id, email: user.email };
    const { roleCodes, permissionCodes } =
      await this.accesService.getPermissionsForUser(user.id);

    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        email: user.email,
        nom: user.nom,
        prenom: user.prenom,
        roles: roleCodes,
        permissions: permissionCodes,
        mustChangePassword: user.mustChangePassword,
      },
    };
  }
}
