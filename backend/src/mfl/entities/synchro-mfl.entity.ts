import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

export enum StatutSynchroMfl {
  EN_COURS = 'EN_COURS',
  REUSSIE = 'REUSSIE',
  /** Exécutée pour de bon mais sans rien écrire (simulation) : ne sert pas de point de reprise. */
  SIMULEE = 'SIMULEE',
  ECHEC = 'ECHEC',
}

export enum ModeSynchroMfl {
  /** Tout l'export (sans `PatchDate`) : seul mode qui voit les FOSA disparues. */
  COMPLET = 'COMPLET',
  /** Depuis la dernière synchronisation réussie (`PatchDate`). */
  INCREMENTAL = 'INCREMENTAL',
}

/** Une exécution de la synchronisation avec la MFL : sert de journal et de point de reprise. */
@Entity('synchros_mfl')
export class SynchroMfl {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'enum', enum: ModeSynchroMfl })
  mode: ModeSynchroMfl;

  @Column({ type: 'enum', enum: StatutSynchroMfl })
  statut: StatutSynchroMfl;

  /** `PatchDate` effectivement envoyée (mode incrémental). */
  @Column({ type: 'timestamptz', nullable: true })
  depuis: Date | null;

  @Column({ type: 'timestamptz' })
  debutLe: Date;

  @Column({ type: 'timestamptz', nullable: true })
  finLe: Date | null;

  @Column({ type: 'uuid', nullable: true })
  declencheePar: string | null;

  /** Rapport complet (voir `RapportSynchroMfl`) ; vide en cas d'échec avant l'export. */
  @Column({ type: 'jsonb', nullable: true })
  rapport: Record<string, unknown> | null;

  /** Message d'échec, sans identifiants ni jeton. */
  @Column({ type: 'text', nullable: true })
  erreur: string | null;

  @CreateDateColumn()
  createdAt: Date;
}
