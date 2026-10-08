import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

/**
 * Une version du formulaire : instantané complet des champs personnalisés après
 * une modification. Toutes les versions sont conservées (manuel de gouvernance,
 * confirmé le 07/10/2026) ; chaque fiche indique la version du formulaire avec
 * laquelle elle a été enregistrée en dernier.
 */
@Entity('formulaire_versions')
export class FormulaireVersion {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index({ unique: true })
  @Column({ type: 'int' })
  numero: number;

  /** Ce qui a changé, en une phrase (« Ajout du champ … »). */
  @Column({ type: 'varchar', length: 300 })
  changement: string;

  /** Motif ou référence de la décision, facultatif. */
  @Column({ type: 'text', nullable: true })
  motif: string | null;

  /** Tous les champs, actifs ou non, tels qu'ils étaient après la modification. */
  @Column({ type: 'jsonb' })
  definition: Record<string, unknown>[];

  /** Réglages des champs de base à cette version. */
  @Column({ type: 'jsonb', default: () => "'[]'" })
  base: Record<string, unknown>[];

  @Column({ type: 'uuid' })
  auteurId: string;

  @CreateDateColumn()
  createdAt: Date;
}
