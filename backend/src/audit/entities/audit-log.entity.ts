import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';

// Sémantique ORM brute (INSERT/UPDATE/REMOVE), à ne pas confondre avec
// TypeActionAudit (ascp/entities/ascp-audit-log.entity.ts) qui porte une
// sémantique métier (CREATION/MODIFICATION/SUPPRESSION_LOGIQUE) propre à
// l'agrégat ASCp.
export enum TypeOperationAudit {
  INSERT = 'INSERT',
  UPDATE = 'UPDATE',
  REMOVE = 'REMOVE',
  // Écrites par AuthService (entité « Connexion »), pas par l'abonné TypeORM.
  CONNEXION = 'CONNEXION',
  CONNEXION_ECHEC = 'CONNEXION_ECHEC',
}

/**
 * Journal d'audit générique, polymorphe (`entite` + `entiteId`), pour toutes
 * les entités sensibles hors ASCp (RBAC : User, Role, Permission,
 * RolePermission, UserRoleAssignment, Menu — voir entites-auditees.ts).
 * L'agrégat ASCp garde sa table dédiée à FK réelle (ascp_audit_log),
 * conformément à la recommandation DBA déjà documentée sur cette entité
 * (intégrité référentielle prioritaire pour l'agrégat le plus volumineux).
 *
 * Alimenté uniquement par AuditSubscriber (audit.subscriber.ts) — jamais
 * écrit directement par un service.
 */
@Entity('audit_log')
@Index(['entite', 'entiteId', 'horodatage'])
@Index(['utilisateurId', 'horodatage'])
export class AuditLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 100 })
  entite: string;

  @Column({ type: 'varchar' })
  entiteId: string;

  @Column({ type: 'enum', enum: TypeOperationAudit })
  operation: TypeOperationAudit;

  @Column({ type: 'uuid', nullable: true })
  utilisateurId: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'utilisateurId' })
  utilisateur: User | null;

  @CreateDateColumn()
  horodatage: Date;

  @Column({ type: 'jsonb', nullable: true })
  avant: Record<string, unknown> | null;

  @Column({ type: 'jsonb', nullable: true })
  apres: Record<string, unknown> | null;
}
