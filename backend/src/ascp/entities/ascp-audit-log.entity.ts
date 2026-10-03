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
  // §6.3 (vérification/validation des données) : sans ces trois valeurs, une
  // validation, un rejet et un changement de statut sont journalisés comme de
  // simples MODIFICATION et deviennent indiscernables à la relecture de
  // l'historique. Le service les qualifie via audit/audit-context.ts
  // (executerAvecAction), le subscriber reste automatique.
  VALIDATION = 'VALIDATION',
  REJET = 'REJET',
  // Chaîne de validation à trois étapes (manuel de gouvernance, POS-01).
  SOUMISSION = 'SOUMISSION',
  ENREGISTREMENT = 'ENREGISTREMENT',
  CONFIRMATION = 'CONFIRMATION',
  CHANGEMENT_STATUT = 'CHANGEMENT_STATUT',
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

  /**
   * Nom de l'entité réellement mutée (« Ascp », « Contrat », « Activite »…).
   * L'historique d'une fiche agrège désormais les collections liées
   * (catégories, contrat, activités, modules validés… — voir
   * audit/entites-auditees.ts) : sans cette colonne, une ligne portant
   * `{ montantMensuel: … }` serait illisible puisque rattachée à l'ascpId et
   * non à la table d'origine.
   */
  @Column({ type: 'varchar', length: 100, default: 'Ascp' })
  entiteSource: string;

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
