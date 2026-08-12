import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Ascp } from './ascp.entity';
import { Localite } from '../../geographie/entities/localite.entity';

/**
 * Zone d'intervention d'un ASCp — liste de localités couvertes, avec période
 * de validité (§9, champ 34 : « Localités couvertes »). Un ASCp peut couvrir
 * plusieurs localités simultanément, d'où une table de liaison plutôt qu'un
 * champ multi-valué sur Ascp.
 */
@Entity('ascp_zones_intervention')
@Index(['ascpId'])
export class ZoneIntervention {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  ascpId: string;

  @ManyToOne(() => Ascp, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ascpId' })
  ascp: Ascp;

  @Column({ type: 'uuid' })
  localiteId: string;

  @ManyToOne(() => Localite, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'localiteId' })
  localite: Localite;

  @Column({ type: 'date' })
  dateDebut: string;

  @Column({ type: 'date', nullable: true })
  dateFin: string | null;
}
