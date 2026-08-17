import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Ascp } from './ascp.entity';

/**
 * Difficultés rencontrées dans l'exercice, cases à cocher multiples
 * (§9, champ 69) — une ligne par difficulté déclarée.
 */
@Entity('ascp_difficultes_rencontrees')
@Index(['ascpId'])
export class DifficulteRencontree {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  ascpId: string;

  @ManyToOne(() => Ascp, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ascpId' })
  ascp: Ascp;

  @Column()
  type: string;

  @Column({ type: 'text', nullable: true })
  descriptif: string | null;
}
