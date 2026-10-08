import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Ascp } from './ascp.entity';

// Cahier des charges §9, champ 68
export enum TypeContrat {
  PERMANENT = 'PERMANENT',
  TEMPORAIRE = 'TEMPORAIRE',
}

/**
 * Motivation financière et contractualisation d'un ASCp (§9, champs 62-68).
 * Alimente les exports de paiement (proposition technique §8) — sans
 * moteur de décaissement, hors périmètre budgétaire.
 */
@Entity('ascp_contrats')
@Index(['ascpId'])
export class Contrat {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  ascpId: string;

  @ManyToOne(() => Ascp, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ascpId' })
  ascp: Ascp;

  @Column({ default: false })
  motivationFinanciere: boolean;

  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true })
  montantMensuel: string | null;

  @Column({ default: false })
  contractualise: boolean;

  @Column({ nullable: true })
  organisationContractuelle: string;

  /** Précision quand l'organisation choisie est « Autres (à préciser) ». */
  @Column({ type: 'varchar', length: 200, nullable: true })
  organisationAutrePrecision: string | null;

  @Column({ type: 'date', nullable: true })
  debutPriseEnCharge: string | null;

  @Column({ type: 'date', nullable: true })
  finContrat: string | null;

  @Column({ type: 'enum', enum: TypeContrat, nullable: true })
  typeContrat: TypeContrat | null;
}
