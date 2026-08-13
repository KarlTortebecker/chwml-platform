import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { User } from './entities/user.entity';
import { CreateUserDto } from './dto/create-user.dto';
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

    const { passwordHash: _passwordHash, ...result } = saved;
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
    return users.map(({ passwordHash: _passwordHash, ...u }) => u);
  }
}
