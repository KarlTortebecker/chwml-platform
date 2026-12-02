import {
  Entity,
  PrimaryGeneratedColumn,
  Generated,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';

export enum CategorieIncident {
  CONNEXION = 'CONNEXION',
  SAISIE = 'SAISIE',
  COMPORTEMENT = 'COMPORTEMENT',
  SECURITE = 'SECURITE',
  AUTRE = 'AUTRE',
}

/** Classement par l'administrateur à l'accusé de réception (POS-08). */
export enum GraviteIncident {
  CRITIQUE = 'CRITIQUE',
  STANDARD = 'STANDARD',
}

export enum StatutIncident {
  SIGNALE = 'SIGNALE',
  ACCUSE = 'ACCUSE',
  TRANSMIS = 'TRANSMIS',
  RESOLU = 'RESOLU',
}

export interface Reclassement {
  de: GraviteIncident;
  vers: GraviteIncident;
  motif: string;
  parId: string;
  le: string;
}

/**
 * Journal des incidents (manuel de gouvernance, POS-08) : tout incident technique signalé au service d'assistance,
 * son classement, sa transmission éventuelle au fournisseur et sa résolution, pour l'examen trimestriel.
 */
@Entity('incidents')
export class Incident {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** Numéro d'ordre, affiché sous la forme INC-AAAA-NNNN. */
  @Column({ type: 'int', unique: true })
  @Generated('increment')
  numero: number;

  @Column({ type: 'varchar', length: 200 })
  titre: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'varchar', length: 20 })
  categorie: CategorieIncident;

  /** Null tant que l'administrateur n'a pas accusé réception et classé l'incident. */
  @Column({ type: 'varchar', length: 10, nullable: true })
  gravite: GraviteIncident | null;

  @Column({ type: 'varchar', length: 20, default: StatutIncident.SIGNALE })
  statut: StatutIncident;

  /** Qui a signalé l'incident (nom et contact), par le canal désigné. */
  @Column({ type: 'varchar', length: 200 })
  signalePar: string;

  @Column({ type: 'timestamp' })
  signaleLe: Date;

  @Column({ type: 'timestamp', nullable: true })
  accuseLe: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  transmisLe: Date | null;

  /** Fournisseur de la plateforme, avec notification du coordinateur national. */
  @Column({ type: 'varchar', length: 200, nullable: true })
  transmisA: string | null;

  @Column({ type: 'timestamp', nullable: true })
  resoluLe: Date | null;

  @Column({ type: 'text', nullable: true })
  resolution: string | null;

  /** Reclassements successifs de la gravité : le journal en garde la trace, avec leur motif. */
  @Column({ type: 'jsonb', nullable: true })
  reclassements: Reclassement[] | null;

  /** Date de l'alerte « en retard » envoyée par courriel, pour ne pas la répéter. */
  @Column({ type: 'timestamp', nullable: true })
  alerteRetardLe: Date | null;

  /** Date d'examen à la réunion de gouvernance trimestrielle. */
  @Column({ type: 'date', nullable: true })
  examineLe: string | null;

  @Column({ type: 'uuid' })
  enregistreParId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'enregistreParId' })
  enregistrePar: User;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
