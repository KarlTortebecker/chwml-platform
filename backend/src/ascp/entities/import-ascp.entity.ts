import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

export enum ModeImport {
  /** Refuse toute ligne dont l'agent existe déjà. */
  CREATION = 'CREATION',
  /** Refuse toute ligne dont l'agent n'existe pas encore. */
  MISE_A_JOUR = 'MISE_A_JOUR',
  /** Crée ou met à jour : le mode des reprises rejouables. */
  UPSERT = 'UPSERT',
}

export enum StatutImport {
  EN_COURS = 'EN_COURS',
  TERMINE = 'TERMINE',
  ECHEC = 'ECHEC',
}

export enum ResultatLigne {
  CREE = 'CREE',
  MIS_A_JOUR = 'MIS_A_JOUR',
  /** Fiche retrouvée, déjà conforme au fichier : rien n'est écrit. */
  INCHANGE = 'INCHANGE',
  IGNORE = 'IGNORE',
  REJETE = 'REJETE',
}

export interface LigneRapport {
  ligne: number;
  resultat: ResultatLigne;
  message: string;
}

/**
 * Un lot d'import en masse d'agents : ce qui a été demandé, où il en est et ce
 * qu'il a donné. Le traitement d'un fichier de plusieurs dizaines de milliers
 * de lignes dure plusieurs minutes ; il se déroule donc en arrière-plan et
 * l'interface relit cette ligne pour suivre l'avancement.
 *
 * `rapport` ne garde que les lignes qui méritent d'être lues (rejetées,
 * ignorées, ou créées avec un avertissement), plafonnées : le détail des
 * lignes sans histoire serait du poids mort.
 */
@Entity('imports_ascp')
export class ImportAscp {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 255 })
  nomFichier: string;

  @Column({ type: 'varchar', length: 20 })
  mode: ModeImport;

  /** Simulation : tout est contrôlé et compté, rien n'est écrit. */
  @Column({ type: 'boolean', default: false })
  simulation: boolean;

  /**
   * Reprise validée par la DOSTS : les fiches importées sont marquées validées, sans
   * passer par les quatre étapes de la chaîne (décision du 08/10/2026 pour les
   * agents du fichier nettoyé). Réservé à qui détient ASCP_VALIDATE.
   */
  @Column({ type: 'boolean', default: false })
  valider: boolean;

  @Index()
  @Column({ type: 'varchar', length: 20, default: StatutImport.EN_COURS })
  statut: StatutImport;

  @Column({ type: 'int', default: 0 })
  total: number;

  @Column({ type: 'int', default: 0 })
  traitees: number;

  @Column({ type: 'int', default: 0 })
  creees: number;

  @Column({ type: 'int', default: 0 })
  misesAJour: number;

  @Column({ type: 'int', default: 0 })
  inchangees: number;

  @Column({ type: 'int', default: 0 })
  ignorees: number;

  @Column({ type: 'int', default: 0 })
  rejetees: number;

  @Column({ type: 'int', default: 0 })
  avertissements: number;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  rapport: LigneRapport[];

  /** Vrai quand `rapport` a atteint son plafond : des lignes ne sont pas détaillées. */
  @Column({ type: 'boolean', default: false })
  rapportTronque: boolean;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  colonnesReconnues: string[];

  @Column({ type: 'jsonb', default: () => "'[]'" })
  colonnesIgnorees: string[];

  /** Cause d'un échec d'ensemble (hors rejets de lignes). */
  @Column({ type: 'text', nullable: true })
  erreur: string | null;

  @Column({ type: 'uuid' })
  creeParId: string;

  @CreateDateColumn()
  createdAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  termineLe: Date | null;
}
