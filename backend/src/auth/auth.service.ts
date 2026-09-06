import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { I18nService, I18nContext } from 'nestjs-i18n';
import * as bcrypt from 'bcryptjs';
import { UsersService } from '../users/users.service';
import { AccesService } from '../acces/acces.service';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly accesService: AccesService,
    private readonly jwtService: JwtService,
    private readonly i18n: I18nService,
  ) {}

  async login(dto: LoginDto) {
    const lang = I18nContext.current()?.lang;
    const user = await this.usersService.findByEmail(dto.email);
    if (!user || !user.actif)
      throw new UnauthorizedException(
        this.i18n.t('auth.invalidCredentials', { lang }),
      );

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid)
      throw new UnauthorizedException(
        this.i18n.t('auth.invalidCredentials', { lang }),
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
