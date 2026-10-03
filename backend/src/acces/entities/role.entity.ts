import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';
import { RolePermission } from './role-permission.entity';

// Les rôles du catalogue RBAC : la pyramide à quatre niveaux du manuel de
// gouvernance (central, régional, district, aire de santé) et ses profils
// d'accès (§2.3 et tableau 2). Les codes sont stables ; les libellés suivent
// le vocabulaire du manuel.
export enum RoleCode {
  ADMIN_NATIONAL = 'ADMIN_NATIONAL',
  ADMIN_SYSTEME = 'ADMIN_SYSTEME',
  POINT_FOCAL_REGIONAL = 'POINT_FOCAL_REGIONAL',
  EQUIPE_CADRE_DISTRICT = 'EQUIPE_CADRE_DISTRICT',
  RESPONSABLE_FOSA = 'RESPONSABLE_FOSA',
  PARTENAIRE_TECHNIQUE = 'PARTENAIRE_TECHNIQUE',
  UNITE_SIS_AUDIT = 'UNITE_SIS_AUDIT',
}

// Niveau de la pyramide sanitaire auquel le périmètre d'un rôle se rattache
// (proposition §5, colonne « Périmètre »).
export enum TypePerimetre {
  NATIONAL = 'NATIONAL',
  REGION = 'REGION',
  DISTRICT = 'DISTRICT',
  AIRE_SANTE = 'AIRE_SANTE',
  FOSA = 'FOSA',
  CONFIGURABLE = 'CONFIGURABLE', // partenaires — cadré par un AccordPartage, pas par la hiérarchie Localite
}

/**
 * Rôle RBAC — remplace l'ancien enum `Role` (ADMIN/SUPERVISEUR/AGENT_SAISIE/
 * LECTEUR) qui ne correspondait à aucun des 6 rôles définis dans la
 * proposition technique gagnante. Chaque affectation d'un rôle à un
 * utilisateur (UserRoleAssignment) porte l'instance concrète du périmètre
 * (ex. quelle région précise) ; ce que porte Role est le *type* de périmètre.
 */
@Entity('roles')
export class Role {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // varchar au lieu d'un enum PostgreSQL pour permettre la création de rôles
  // dynamiques depuis l'interface d'administration (module admin rôles).
  // RoleCode reste exporté pour la compatibilité du seed et de la matrice.
  @Column({ type: 'varchar', length: 100, unique: true })
  code: string;

  @Column()
  libelle: string;

  @Column({ type: 'enum', enum: TypePerimetre })
  typePerimetre: TypePerimetre;

  // §7 proposition : « masquage de champs sensibles ... pour les rôles à
  // privilège réduit » — indicateur grossier consommé par la couche de
  // sérialisation (non implémentée dans ce lot, voir décisions ouvertes).
  @Column({ default: false })
  masquageChampsSensibles: boolean;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @OneToMany(() => RolePermission, (rp) => rp.role)
  rolePermissions: RolePermission[];
}
