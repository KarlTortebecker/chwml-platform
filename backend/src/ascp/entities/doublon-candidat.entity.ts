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

  @CreateDateColumn()
  dateDetection: Date;
}
