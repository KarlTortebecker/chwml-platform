import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';

export enum StatutDemande {
  SOUMISE = 'SOUMISE',
  EN_REVUE = 'EN_REVUE',
  ACCEPTEE = 'ACCEPTEE',
  REFUSEE = 'REFUSEE',
}

// Types d'entité couverts par le workflow de demande de modification (§10 —
// section "Workflow"). Référence polymorphe assumée (entiteType + entiteId) :
// choix de modélisation n°3, voir docs/analyse-technique-modele-domaine-ASCp.md.
export enum EntiteCible {
  ASCP = 'ASCP',
  LOCALITE = 'LOCALITE',
  STRUCTURE_SANITAIRE = 'STRUCTURE_SANITAIRE',
}

/**
 * Demande de modification soumise à validation avant application — le §10 du
 * cahier des charges exige ce mécanisme pour ASCp, Localite et
 * StructureSanitaire, jusqu'au niveau des attributs. Contrairement à
 * AscpAuditLog (journal après coup, table dédiée avec FK réelle), cette
 * entité reste polymorphe car elle doit couvrir plusieurs types d'entité par
 * nature — le volume attendu est bien plus faible que celui de l'audit.
 */
@Entity('demandes_modification')
export class DemandeModification {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'enum', enum: EntiteCible })
  entiteType: EntiteCible;

  @Column({ type: 'uuid' })
  entiteId: string;

  @Column()
  attribut: string;

  @Column({ type: 'text', nullable: true })
  ancienneValeur: string | null;

  @Column({ type: 'text' })
  nouvelleValeur: string;

  @Column({ type: 'text', nullable: true })
  motif: string | null;

  @Column({ type: 'enum', enum: StatutDemande, default: StatutDemande.SOUMISE })
  statut: StatutDemande;

  @Column({ type: 'date', nullable: true })
  dateValiditeTemporelle: string | null;

  @Column({ type: 'uuid' })
  soumisParId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'soumisParId' })
  soumisPar: User;

  /**
   * Retour de l'examinateur à l'auteur de la demande — §10 : « fournir les
   * informations nécessaires pour assurer le suivi auprès de l'utilisateur
   * qui a soumis la demande ». Obligatoire au refus (motif), facultatif à
   * l'acceptation.
   */
  @Column({ type: 'text', nullable: true })
  commentaireExamen: string | null;

  @Column({ type: 'uuid', nullable: true })
  examineParId: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'examineParId' })
  examinePar: User | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
