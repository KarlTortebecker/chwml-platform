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
 * Suivi de supervision d'un ASCp (§9, champs 59-61). Alimente le tableau de
 * bord de performance (proposition technique §8).
 */
@Entity('ascp_supervisions')
@Index(['ascpId'])
export class Supervision {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  ascpId: string;

  @ManyToOne(() => Ascp, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ascpId' })
  ascp: Ascp;

  @Column({ nullable: true })
  frequence: string;

  @Column({ type: 'date', nullable: true })
  dateDerniereSupervision: string | null;

  @Column({ nullable: true })
  entiteSuperviseuse: string;

  @Column({ nullable: true })
  profilSuperviseur: string;
}
