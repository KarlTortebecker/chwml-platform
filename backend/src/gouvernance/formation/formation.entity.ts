import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';

export enum ResultatFormation {
  VALIDEE = 'VALIDEE',
  NON_VALIDEE = 'NON_VALIDEE',
  /** Compte créé sans formation préalable, sur décision motivée de l'administrateur (tracée ici). */
  DEROGATION = 'DEROGATION',
}

export enum OrganisateurFormation {
  SECRETARIAT_TECHNIQUE = 'SECRETARIAT_TECHNIQUE',
  POINT_FOCAL_REGIONAL = 'POINT_FOCAL_REGIONAL',
}

/**
 * Journal de formation (manuel de gouvernance, POS-07) : une ligne par personne formée. Le compte d'un nouvel
 * utilisateur n'est créé que si une ligne VALIDEE (ou une dérogation motivée) existe pour son adresse.
 * Journal en ajout seul : une erreur se corrige par une nouvelle ligne, pas par une modification.
 */
@Entity('formations_utilisateurs')
export class FormationUtilisateur {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** Adresse e-mail en minuscules : la personne est identifiée avant que son compte n'existe. */
  @Index()
  @Column({ type: 'varchar', length: 255 })
  email: string;

  @Column({ type: 'varchar', length: 200 })
  nomComplet: string;

  /** Profil visé (code de rôle) ; texte libre pour une structure extérieure. */
  @Column({ type: 'varchar', length: 60, nullable: true })
  profil: string | null;

  /** Structure d'origine, notamment pour une structure extérieure au MINSANTE. */
  @Column({ type: 'varchar', length: 200, nullable: true })
  structure: string | null;

  @Column({ type: 'varchar', length: 30 })
  organisateur: OrganisateurFormation;

  @Column({ type: 'date' })
  dateSession: string;

  /** Modules ou supports de formation suivis. */
  @Column({ type: 'text', nullable: true })
  modules: string | null;

  @Column({ type: 'varchar', length: 20 })
  resultat: ResultatFormation;

  /** Observation ; justification obligatoire pour une dérogation. */
  @Column({ type: 'text', nullable: true })
  commentaire: string | null;

  @Column({ type: 'uuid' })
  enregistreParId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'enregistreParId' })
  enregistrePar: User;

  @CreateDateColumn()
  createdAt: Date;
}
