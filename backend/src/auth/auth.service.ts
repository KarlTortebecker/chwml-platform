import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { I18nService, I18nContext } from 'nestjs-i18n';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { UsersService } from '../users/users.service';
import { AccesService } from '../acces/acces.service';
import { LoginDto } from './dto/login.dto';
import { LimiteTentatives } from './limite-tentatives';
import { SecondFacteur } from './second-facteur';
import {
  AuditLog,
  TypeOperationAudit,
} from '../audit/entities/audit-log.entity';

/** Échecs tolérés sur 15 minutes : par compte, puis par adresse (un bureau entier partage souvent la sienne). */
const ECHECS_MAX_PAR_COMPTE = 10;
const ECHECS_MAX_PAR_ADRESSE = 60;
/** Hachage bcrypt (12 tours) d'un mot de passe jeté : sert à égaliser le temps de réponse d'un compte inconnu. */
const HACHAGE_FACTICE = bcrypt.hashSync('mot-de-passe-factice', 12);

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly usersService: UsersService,
    private readonly accesService: AccesService,
    private readonly jwtService: JwtService,
    private readonly i18n: I18nService,
    private readonly limite: LimiteTentatives,
    private readonly secondFacteur: SecondFacteur,
    @InjectRepository(AuditLog) private readonly audit: Repository<AuditLog>,
  ) {}

  /**
   * Trace d'une connexion au journal d'audit, réussie ou non. Les essais bloqués par le limiteur ne sont pas tracés
   * (leur nombre n'est pas borné). Une panne du journal n'empêche pas de se connecter.
   */
  private async tracer(
    email: string,
    adresse: string,
    utilisateurId: string | null,
    motifEchec?: string,
  ): Promise<void> {
    try {
      await this.audit.insert({
        entite: 'Connexion',
        entiteId: utilisateurId ?? email.slice(0, 255),
        // Un échec n'est l'acte de personne : l'attribuer au compte visé accuserait sa victime.
        operation: motifEchec
          ? TypeOperationAudit.CONNEXION_ECHEC
          : TypeOperationAudit.CONNEXION,
        utilisateurId: motifEchec ? null : utilisateurId,
        avant: null,
        apres: {
          email,
          adresse,
          ...(motifEchec ? { motif: motifEchec } : {}),
          ...(motifEchec && utilisateurId ? { compteId: utilisateurId } : {}),
        },
      });
    } catch (e: unknown) {
      this.logger.warn(`Connexion non tracée : ${String(e)}`);
    }
  }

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

    // La tentative est comptée AVANT la vérification : des requêtes simultanées passeraient toutes le contrôle ci-dessus
    // avant qu'une seule ait échoué. Un succès la rend (`liberer`).
    this.limite.echec(cleCompte);
    this.limite.echec(cleAdresse);
    const echec = async (motif: string, utilisateurId: string | null) => {
      await this.tracer(dto.email, adresse, utilisateurId, motif);
      return new UnauthorizedException(
        this.i18n.t('auth.invalidCredentials', { lang }),
      );
    };
    const user = await this.usersService.findByEmail(dto.email);
    // Même coût de calcul pour un compte inconnu, désactivé ou actif : le délai ne révèle pas l'état du compte.
    const valid = await bcrypt.compare(
      dto.password,
      user?.passwordHash ?? HACHAGE_FACTICE,
    );
    if (!user) throw await echec('compte inconnu', null);
    if (!user.actif) throw await echec('compte désactivé', user.id);
    if (!valid) throw await echec('mot de passe incorrect', user.id);

    if (await this.secondFacteur.requis(user)) {
      // Mot de passe juste mais code absent : l'écran le demande ; ce n'est pas un échec.
      if (!dto.code)
        throw new UnauthorizedException({
          statusCode: 401,
          codeErreur: 'MFA_REQUIS',
          message: this.i18n.t('auth.mfaRequis', { lang }),
        });
      if (!(await this.secondFacteur.verifier(user, dto.code))) {
        await echec('code de double authentification incorrect', user.id);
        throw new UnauthorizedException({
          statusCode: 401,
          codeErreur: 'MFA_INVALIDE',
          message: this.i18n.t('auth.mfaCodeInvalide', { lang }),
        });
      }
    }
    // Compteur remis à zéro seulement après tous les facteurs : sinon un code court se devinerait sans limite.
    this.limite.liberer(cleAdresse);
    this.limite.effacer(cleCompte);
    await this.tracer(user.email, adresse, user.id);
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
