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
import { User } from '../../users/entities/user.entity';

export enum TypeActionAudit {
  CREATION = 'CREATION',
  MODIFICATION = 'MODIFICATION',
  SUPPRESSION_LOGIQUE = 'SUPPRESSION_LOGIQUE',
}

/**
 * Journal d'audit append-only, dédié à l'agrégat ASCp (§6.5 : « enregistrer
 * toutes les opérations... horodatage, utilisateur, anciennes et nouvelles
 * valeurs »).
 *
 * Table par agrégat avec FK réelle vers `ascp`, plutôt que la référence
 * polymorphe (entiteType + entiteId) du diagramme de domaine — recommandation
 * DBA n°1, voir docs/analyse-technique-modele-domaine-ASCp.md §5 : l'audit
 * ASCp est le plus volumineux et le plus consulté (historique de statut,
 * traçabilité des modifications), l'intégrité référentielle prime ici sur la
 * généricité. Localite et StructureSanitaire n'ont pas leur propre table
 * d'audit pour l'instant (données de référence synchronisées, changements
 * moins fréquents) — à revoir si besoin.
 */
@Entity('ascp_audit_log')
@Index(['ascpId', 'horodatage'])
export class AscpAuditLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  ascpId: string;

  @ManyToOne(() => Ascp, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ascpId' })
  ascp: Ascp;

  @Column({ type: 'enum', enum: TypeActionAudit })
  action: TypeActionAudit;

  @Column({ type: 'uuid', nullable: true })
  utilisateurId: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'utilisateurId' })
  utilisateur: User | null;

  @CreateDateColumn()
  horodatage: Date;

  @Column({ type: 'jsonb', nullable: true })
  anciennesValeurs: Record<string, unknown> | null;

  @Column({ type: 'jsonb', nullable: true })
  nouvellesValeurs: Record<string, unknown> | null;

  // Recommandation DBA : partitionner cette table par mois + politique de
  // rétention une fois le volume réel connu (non précisé au cahier des
  // charges, à valider avec CHAI) — voir analyse technique §5.
}
