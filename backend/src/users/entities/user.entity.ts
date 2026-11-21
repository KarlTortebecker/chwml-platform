import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { UserRoleAssignment } from '../../acces/entities/user-role-assignment.entity';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  email: string;

  @Column()
  passwordHash: string;

  @Column()
  nom: string;

  @Column()
  prenom: string;

  // Remplace l'ancien `roles: Role[]` (enum array) — voir
  // acces/entities/user-role-assignment.entity.ts et
  // docs/analyse-technique-modele-domaine-ASCp.md, RBAC.
  @OneToMany(() => UserRoleAssignment, (assignment) => assignment.user)
  roleAssignments: UserRoleAssignment[];

  @Column({ default: true })
  actif: boolean;

  @Column({ default: false })
  mustChangePassword: boolean;

  /** Dernière connexion réussie ; sert à signaler les comptes inactifs (POS-05). */
  @Column({ type: 'timestamp', nullable: true })
  derniereConnexion: Date | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
