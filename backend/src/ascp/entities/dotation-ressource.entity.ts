import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Ascp } from './ascp.entity';
import { Ressource } from '../../referentiels/entities/ressource.entity';

/**
 * Dotation d'un équipement ou d'un intrant/médicament à un ASCp
 * (§9, champs 48-49).
 */
@Entity('ascp_dotations_ressource')
@Index(['ascpId'])
export class DotationRessource {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  ascpId: string;

  @ManyToOne(() => Ascp, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ascpId' })
  ascp: Ascp;

  @Column({ type: 'uuid' })
  ressourceId: string;

  @ManyToOne(() => Ressource, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'ressourceId' })
  ressource: Ressource;

  @Column({ type: 'date', nullable: true })
  dateAttribution: string | null;

  @Column({ type: 'int', nullable: true })
  quantite: number | null;
}
