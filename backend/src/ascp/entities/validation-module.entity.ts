import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { ParcoursFormation } from './parcours-formation.entity';
import { ModuleFormation } from '../../referentiels/entities/module-formation.entity';

/**
 * Validation d'un module de formation par un ASCp, avec année de validation
 * (§9, champs 44 et note « année de validation de chaque module »).
 */
@Entity('ascp_validations_module')
@Index(['parcoursFormationId'])
export class ValidationModule {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  parcoursFormationId: string;

  @ManyToOne(() => ParcoursFormation, (parcours) => parcours.validations, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'parcoursFormationId' })
  parcoursFormation: ParcoursFormation;

  @Column({ type: 'uuid' })
  moduleFormationId: string;

  @ManyToOne(() => ModuleFormation, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'moduleFormationId' })
  moduleFormation: ModuleFormation;

  @Column({ type: 'int', nullable: true })
  anneeValidation: number | null;

  @Column({ nullable: true })
  statutCompletion: string;
}
