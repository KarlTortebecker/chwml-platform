import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Ascp } from './ascp.entity';
import { StructureSanitaire } from '../../geographie/entities/structure-sanitaire.entity';

/**
 * Historique des rattachements FOSA d'un ASCp, à validité temporelle
 * (dateDebut/dateFin) plutôt qu'un moteur de versionnement complet des
 * hiérarchies — arbitrage budgétaire repris de la proposition technique §I.7
 * (choix de modélisation n°4). `Ascp.structureRattachementActuelleId` porte
 * la valeur courante dénormalisée pour les lectures fréquentes.
 */
@Entity('ascp_affectations')
@Index(['ascpId'])
export class Affectation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  ascpId: string;

  @ManyToOne(() => Ascp, (ascp) => ascp.affectations, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ascpId' })
  ascp: Ascp;

  @Column({ type: 'uuid' })
  structureSanitaireId: string;

  @ManyToOne(() => StructureSanitaire, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'structureSanitaireId' })
  structureSanitaire: StructureSanitaire;

  @Column({ type: 'date' })
  dateDebut: string;

  @Column({ type: 'date', nullable: true })
  dateFin: string | null;
}
