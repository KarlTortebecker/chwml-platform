import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { UsersService } from '../../users/users.service';
import { AccesService } from '../../acces/acces.service';
import { AuthenticatedUser } from '../../acces/types/authenticated-user.type';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    cfg: ConfigService,
    private readonly usersService: UsersService,
    private readonly accesService: AccesService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: cfg.getOrThrow<string>('JWT_SECRET'),
      ignoreExpiration: false,
    });
  }

  // Rôles/permissions résolus depuis la base à chaque requête (pas depuis
  // le JWT) pour qu'une révocation de rôle soit effective immédiatement —
  // voir acces/types/authenticated-user.type.ts.
  async validate(payload: {
    sub: string;
    email: string;
  }): Promise<AuthenticatedUser> {
    const user = await this.usersService.findById(payload.sub);
    if (!user || !user.actif) throw new UnauthorizedException();

    const { roleCodes, permissionCodes } =
      await this.accesService.getPermissionsForUser(user.id);
    return { ...user, roleCodes, permissionCodes };
  }
}
