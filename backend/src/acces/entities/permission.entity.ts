import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';
import { RolePermission } from './role-permission.entity';

export enum TypeAction {
  CREATE = 'CREATE',
  READ = 'READ',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE',
  EXPORT = 'EXPORT',
  VALIDATE = 'VALIDATE',
  ADMINISTER = 'ADMINISTER',
}

/**
 * Permission fine-grained : une action sur une ressource (ex. CREATE sur
 * ASCP). `code` est la valeur utilisée par @RequirePermissions() sur les
 * routes et par PermissionsGuard — voir acces/constants/permissions.constants.ts
 * pour le catalogue source de vérité, rejoué à la fois dans les décorateurs
 * et dans le seed.
 */
@Entity('permissions')
export class Permission {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  code: string;

  @Column()
  ressource: string;

  @Column({ type: 'enum', enum: TypeAction })
  action: TypeAction;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @OneToMany(() => RolePermission, (rp) => rp.permission)
  rolePermissions: RolePermission[];
}
