import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { Ascp } from './ascp.entity';
import { User } from '../../users/entities/user.entity';

export enum StatutDoublon {
  DETECTE = 'DETECTE',
  CONFIRME = 'CONFIRME',
  REJETE = 'REJETE',
  FUSIONNE = 'FUSIONNE',
}

/**
 * Doublon candidat détecté entre deux fiches ASCp (§6.3 : « détection de
 * doublons et mécanismes de dé-duplication »). Recommandation DBA : la
 * détection s'appuie sur `pg_trgm` (index GIN + `similarity()`) côté
 * requête plutôt qu'un algorithme entièrement applicatif — voir
 * docs/analyse-technique-modele-domaine-ASCp.md §5.
 */
@Entity('ascp_doublons_candidats')
@Index(['ascpAId', 'ascpBId'], { unique: true })
export class DoublonCandidat {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  ascpAId: string;

  @ManyToOne(() => Ascp, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ascpAId' })
  ascpA: Ascp;

  @Column({ type: 'uuid' })
  ascpBId: string;

  @ManyToOne(() => Ascp, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ascpBId' })
  ascpB: Ascp;

  @Column({ type: 'float', nullable: true })
  scoreSimilarite: number | null;

  @Column({ type: 'text', nullable: true })
  criteresCompares: string | null; // ex. "nom,telephone,dateNaissance"

  @Column({ type: 'enum', enum: StatutDoublon, default: StatutDoublon.DETECTE })
  statut: StatutDoublon;

  /**
   * Fiche conservée à l'issue d'une fusion. L'autre reste en base, marquée par
   * `Ascp.fusionneVersId` : le §10 exige un cycle de vie « sans suppression
   * physique » et la conservation de l'historique « y compris les fusions ».
   */
  @Column({ type: 'uuid', nullable: true })
  conserveId: string | null;

  @Column({ type: 'uuid', nullable: true })
  traiteParId: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'traiteParId' })
  traitePar: User | null;

  @Column({ type: 'timestamp', nullable: true })
  dateTraitement: Date | null;

  /** Motif du rejet, ou note de fusion — restitué dans l'écran de traitement. */
  @Column({ type: 'text', nullable: true })
  commentaire: string | null;

  @CreateDateColumn()
  dateDetection: Date;
}
