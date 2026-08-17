import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Index,
} from 'typeorm';
import { Permission } from './permission.entity';

/**
 * Item de navigation. La visibilité d'un item pour un utilisateur donné se
 * calcule en filtrant sur `permissionRequise` (null = visible à tout
 * utilisateur authentifié) — voir AccesService.getMenuForUser(). Consommé
 * par GET /acces/menu côté frontend pour construire la navigation
 * dynamiquement plutôt que de coder les rôles en dur dans l'UI.
 */
@Entity('menus')
@Index(['parentId', 'ordre'])
export class Menu {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  code: string;

  @Column()
  libelle: string;

  @Column({ type: 'varchar', nullable: true })
  icone: string | null;

  @Column({ type: 'varchar', nullable: true })
  route: string | null;

  @Column({ type: 'int', default: 0 })
  ordre: number;

  @Column({ type: 'uuid', nullable: true })
  parentId: string | null;

  @ManyToOne(() => Menu, (menu) => menu.enfants, {
    nullable: true,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'parentId' })
  parent: Menu | null;

  @OneToMany(() => Menu, (menu) => menu.parent)
  enfants: Menu[];

  @Column({ type: 'uuid', nullable: true })
  permissionRequiseId: string | null;

  @ManyToOne(() => Permission, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'permissionRequiseId' })
  permissionRequise: Permission | null;
}
