import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Ascp } from './ascp.entity';

// Cahier des charges §9, champs 50-55 — six familles d'activités menées par l'ASCp
export enum TypeActivite {
  CURATIVE = 'CURATIVE',
  PREVENTIVE = 'PREVENTIVE',
  PROMOTIONNELLE = 'PROMOTIONNELLE',
  REHABILITATION = 'REHABILITATION',
  RAPPORTAGE = 'RAPPORTAGE',
  REFERENCE = 'REFERENCE',
}

@Entity('ascp_activites')
@Index(['ascpId', 'type'])
export class Activite {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  ascpId: string;

  @ManyToOne(() => Ascp, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ascpId' })
  ascp: Ascp;

  @Column({ type: 'enum', enum: TypeActivite })
  type: TypeActivite;

  @Column()
  libelle: string;

  @Column({ type: 'date', nullable: true })
  periode: string | null;
}
