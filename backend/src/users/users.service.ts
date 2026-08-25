import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { User } from './entities/user.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { AccesService } from '../acces/acces.service';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly repo: Repository<User>,
    private readonly accesService: AccesService,
  ) {}

  async create(dto: CreateUserDto): Promise<Omit<User, 'passwordHash'>> {
    const exists = await this.repo.findOne({ where: { email: dto.email } });
    if (exists) throw new ConflictException('Email déjà utilisé');

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = this.repo.create({
      email: dto.email,
      passwordHash,
      nom: dto.nom,
      prenom: dto.prenom,
    });
    const saved = await this.repo.save(user);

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

  async findByEmail(email: string): Promise<User | null> {
    return this.repo.findOne({ where: { email } });
  }

  async findById(id: string): Promise<User> {
    const user = await this.repo.findOne({ where: { id } });
    if (!user) throw new NotFoundException('Utilisateur introuvable');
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
      roles: (roleAssignments ?? [])
        .filter((a) => a.dateFin === null || a.dateFin >= today)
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
    const user = await this.findById(id);

    if (dto.email && dto.email !== user.email) {
      const conflict = await this.repo.findOne({ where: { email: dto.email } });
      if (conflict) throw new ConflictException('Email déjà utilisé');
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
    if (id === requesterId) {
      throw new BadRequestException(
        'Utilisez le formulaire de changement de mot de passe pour modifier votre propre mot de passe',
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
    const user = await this.findById(userId);
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid)
      throw new UnauthorizedException('Mot de passe actuel incorrect');
    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.mustChangePassword = false;
    await this.repo.save(user);
  }

  async setActif(
    id: string,
    actif: boolean,
    requesterId: string,
  ): Promise<Omit<User, 'passwordHash'>> {
    if (id === requesterId) {
      throw new BadRequestException(
        'Impossible de modifier le statut de son propre compte',
      );
    }
    const user = await this.findById(id);
    user.actif = actif;
    const saved = await this.repo.save(user);
    const { passwordHash: _h, ...result } = saved;
    return result;
  }
}
