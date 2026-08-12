import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import { Ascp } from './ascp.entity';
import { ValidationModule } from './validation-module.entity';

/**
 * Parcours de formation d'un ASCp (§9 section IV). Relation 1-1 avec Ascp,
 * mais modélisée en table séparée (pas embedded) car elle porte une
 * collection propre (ValidationModule) que les embedded columns de TypeORM
 * ne gèrent pas correctement.
 */
@Entity('ascp_parcours_formation')
export class ParcoursFormation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', unique: true })
  ascpId: string;

  @OneToOne(() => Ascp, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ascpId' })
  ascp: Ascp;

  @Column({ type: 'int', nullable: true })
  anneeEnrolement: number | null;

  @OneToMany(
    () => ValidationModule,
    (validation) => validation.parcoursFormation,
  )
  validations: ValidationModule[];
}
