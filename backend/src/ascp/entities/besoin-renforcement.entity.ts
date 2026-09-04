import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
  Unique,
} from 'typeorm';
import { Ascp } from './ascp.entity';
import { ModuleFormation } from '../../referentiels/entities/module-formation.entity';

/**
 * Module de formation souhaité par un ASCp au titre du renforcement de
 * capacités (§9, champ 57 « SI OUI QUELS MODULES »). Le oui/non du champ 56
 * est porté par `Ascp.besoinRenforcement` : le cahier des charges autorise
 * « Oui » sans détail de modules, et « Non » doit rester distinguable de
 * l'absence de réponse (d'où un booléen nullable côté Ascp).
 *
 * Réutilise le référentiel ModuleFormation plutôt qu'une liste dédiée : le
 * champ 57 reprend la liste du champ 44 augmentée de quelques modules (RMAC,
 * prévention Covid-19, dépistage des maladies chroniques) — tous seedés dans
 * database/seed.ts.
 */
@Entity('ascp_besoins_renforcement')
@Index(['ascpId'])
@Unique(['ascpId', 'moduleFormationId'])
export class BesoinRenforcement {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  ascpId: string;

  @ManyToOne(() => Ascp, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ascpId' })
  ascp: Ascp;

  @Column({ type: 'uuid' })
  moduleFormationId: string;

  @ManyToOne(() => ModuleFormation, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'moduleFormationId' })
  moduleFormation: ModuleFormation;
}
