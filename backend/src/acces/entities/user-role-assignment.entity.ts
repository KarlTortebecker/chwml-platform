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
import { Role } from './role.entity';
import { Localite } from '../../geographie/entities/localite.entity';
import { AccordPartage } from '../../gouvernance/entities/accord-partage.entity';

/**
 * Affectation d'un rôle à un utilisateur, avec l'instance concrète de
 * périmètre — remplace `User.roles: Role[]` (enum array). Un utilisateur
 * peut cumuler plusieurs affectations (ex. ECD du district A *et*
 * responsable FOSA de tel établissement).
 *
 * `perimetreLocaliteId` porte le périmètre géographique (région/district/
 * aire de santé précise) pour les rôles dont `Role.typePerimetre` pointe
 * vers la hiérarchie Localite. `accordPartageId` porte le périmètre des
 * partenaires (`Role.typePerimetre = CONFIGURABLE`, §5 proposition :
 * « configurable par accord de partage »). Aucun des deux pour
 * ADMIN_NATIONAL / UNITE_SIS_AUDIT (périmètre national).
 *
 * Note : cette table modélise le périmètre mais ne l'applique pas — le
 * filtrage des requêtes par périmètre (ex. un ECD ne doit lister que les
 * ASCp de son district) reste à implémenter au niveau service, voir
 * décisions ouvertes de l'analyse technique.
 */
@Entity('user_role_assignments')
@Index(['userId'])
export class UserRoleAssignment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({ type: 'uuid' })
  roleId: string;

  @ManyToOne(() => Role, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'roleId' })
  role: Role;

  @Column({ type: 'uuid', nullable: true })
  perimetreLocaliteId: string | null;

  @ManyToOne(() => Localite, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'perimetreLocaliteId' })
  perimetreLocalite: Localite | null;

  @Column({ type: 'uuid', nullable: true })
  accordPartageId: string | null;

  @ManyToOne(() => AccordPartage, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'accordPartageId' })
  accordPartage: AccordPartage | null;

  /**
   * Date d'effet de la fin de l'affectation, **exclusive** : l'affectation est
   * active tant que `dateFin` est nulle ou strictement postérieure à
   * aujourd'hui. Une révocation la pose à la date du jour, ce qui coupe
   * l'accès immédiatement — avec une comparaison « >= aujourd'hui », retirer
   * un rôle d'administrateur n'aurait produit son effet qu'à minuit.
   */
  @Column({ type: 'date', nullable: true })
  dateFin: string | null;

  @CreateDateColumn()
  createdAt: Date;
}
