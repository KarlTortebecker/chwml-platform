import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { I18nService, I18nContext } from 'nestjs-i18n';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { User } from './entities/user.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { AccesService } from '../acces/acces.service';
import { estCompteInactif } from './compte-inactif';
import { FormationsService } from '../gouvernance/formation/formations.service';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly repo: Repository<User>,
    private readonly accesService: AccesService,
    private readonly i18n: I18nService,
    private readonly formations: FormationsService,
  ) {}

  async create(
    dto: CreateUserDto,
    acteurId: string,
  ): Promise<Omit<User, 'passwordHash'>> {
    const lang = I18nContext.current()?.lang;
    const exists = await this.findByEmail(dto.email);
    if (exists)
      throw new ConflictException(
        this.i18n.t('users.emailAlreadyUsed', { lang }),
      );

    // POS-07 : pas de compte sans formation validée au journal (ou dérogation motivée, consignée après la création).
    const derogation = await this.formations.controlerAvantCreation(
      dto.email,
      dto.derogationFormation,
    );

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = this.repo.create({
      email: dto.email,
      passwordHash,
      nom: dto.nom,
      prenom: dto.prenom,
      // Le mot de passe saisi par l'administrateur est provisoire : l'intéressé le change à sa première connexion.
      mustChangePassword: true,
    });
    // Le compte et la trace de la dérogation sont enregistrés ensemble : jamais l'un sans l'autre.
    const justification = dto.derogationFormation;
    const saved = await this.repo.manager.transaction(async (m) => {
      const compte = await m.getRepository(User).save(user);
      if (derogation && justification) {
        await this.formations.consignerDerogation(
          dto.email,
          `${dto.prenom} ${dto.nom}`.trim(),
          justification,
          acteurId,
          m,
        );
      }
      return compte;
    });

    if (dto.roleId) {
      await this.accesService.assignerRole({
        userId: saved.id,
        roleId: dto.roleId,
        perimetreLocaliteId: dto.perimetreLocaliteId,
      });
    }

    const { passwordHash: _h, ...result } = saved;
    return result;
  }

  /** Mémorise l'heure de la dernière connexion réussie (TypeORM met aussi `updatedAt` à jour). */
  async enregistrerConnexion(id: string): Promise<void> {
    await this.repo.update({ id }, { derniereConnexion: new Date() });
  }

  /**
   * Compte d'une adresse, sans tenir compte de la casse : des comptes antérieurs portent des majuscules. La forme
   * exacte l'emporte, pour que deux anciens comptes ne différant que par la casse restent tous deux joignables.
   */
  async findByEmail(email: string): Promise<User | null> {
    const exact = await this.repo.findOne({ where: { email } });
    if (exact) return exact;
    return this.repo
      .createQueryBuilder('u')
      .where('LOWER(u.email) = :email', { email: email.trim().toLowerCase() })
      .getOne();
  }

  async findById(id: string): Promise<User> {
    const lang = I18nContext.current()?.lang;
    const user = await this.repo.findOne({ where: { id } });
    if (!user)
      throw new NotFoundException(this.i18n.t('users.userNotFound', { lang }));
    return user;
  }

  async findAll(): Promise<Omit<User, 'passwordHash'>[]> {
    const users = await this.repo.find({ order: { createdAt: 'DESC' } });
    return users.map(({ passwordHash: _h, ...u }) => u);
  }

  /** Liste avec rôles actifs inclus pour affichage dans le tableau de gestion. */
  async findAllWithRoles(): Promise<object[]> {
    const today = new Date().toISOString().slice(0, 10);
    const users = await this.repo.find({
      order: { createdAt: 'DESC' },
      relations: {
        roleAssignments: { role: true },
      },
    });

    return users.map(({ passwordHash: _h, roleAssignments, ...u }) => ({
      ...u,
      inactif: estCompteInactif(u),
      roles: (roleAssignments ?? [])
        .filter((a) => a.dateFin === null || a.dateFin > today)
        .map((a) => ({
          assignmentId: a.id,
          code: a.role.code,
          libelle: a.role.libelle,
        })),
    }));
  }

  async update(
    id: string,
    dto: UpdateUserDto,
  ): Promise<Omit<User, 'passwordHash'>> {
    const lang = I18nContext.current()?.lang;
    const user = await this.findById(id);

    if (dto.email && dto.email !== user.email) {
      const conflict = await this.findByEmail(dto.email);
      if (conflict && conflict.id !== id)
        throw new ConflictException(
          this.i18n.t('users.emailAlreadyUsed', { lang }),
        );
      user.email = dto.email;
    }
    if (dto.nom !== undefined) user.nom = dto.nom;
    if (dto.prenom !== undefined) user.prenom = dto.prenom;

    const saved = await this.repo.save(user);
    const { passwordHash: _h, ...result } = saved;
    return result;
  }

  async resetPassword(
    id: string,
    dto: ResetPasswordDto,
    requesterId: string,
  ): Promise<void> {
    const lang = I18nContext.current()?.lang;
    if (id === requesterId) {
      throw new BadRequestException(
        this.i18n.t('users.cannotResetOwnPassword', { lang }),
      );
    }
    const user = await this.findById(id);
    user.passwordHash = await bcrypt.hash(dto.newPassword, 12);
    user.mustChangePassword = true;
    await this.repo.save(user);
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const lang = I18nContext.current()?.lang;
    const user = await this.findById(userId);
    if (newPassword === currentPassword)
      throw new BadRequestException(
        this.i18n.t('users.newPasswordSame', { lang }),
      );
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid)
      throw new UnauthorizedException(
        this.i18n.t('users.currentPasswordIncorrect', { lang }),
      );
    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.mustChangePassword = false;
    await this.repo.save(user);
  }

  async setActif(
    id: string,
    actif: boolean,
    requesterId: string,
  ): Promise<Omit<User, 'passwordHash'>> {
    const lang = I18nContext.current()?.lang;
    if (id === requesterId) {
      throw new BadRequestException(
        this.i18n.t('users.cannotDeactivateSelf', { lang }),
      );
    }
    const user = await this.findById(id);
    user.actif = actif;
    const saved = await this.repo.save(user);
    const { passwordHash: _h, ...result } = saved;
    return result;
  }
}
