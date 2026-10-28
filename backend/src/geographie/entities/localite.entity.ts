import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  JoinColumn,
} from 'typeorm';

// Cahier des charges §9 section II — niveaux de la pyramide administrative/sanitaire
export enum TypeLocalite {
  REGION = 'REGION',
  DEPARTEMENT = 'DEPARTEMENT',
  DISTRICT = 'DISTRICT',
  ARRONDISSEMENT = 'ARRONDISSEMENT',
  // Réunion du 09/10/2026 : les communes s'ajoutent au découpage ; adossées aux
  // arrondissements le plus souvent, mais pas toujours (voir hierarchie.ts).
  COMMUNE = 'COMMUNE',
  AIRE_DE_SANTE = 'AIRE_DE_SANTE',
  QUARTIER = 'QUARTIER',
}

/**
 * Référentiel géographique hiérarchique (région → département → district →
 * arrondissement → aire de santé → quartier), envisagé comme donnée
 * synchronisée depuis la MFL plutôt que saisie localement — voir
 * docs/analyse-technique-modele-domaine-ASCp.md, choix de modélisation n°2.
 *
 * `cheminHierarchique` porte le chemin matérialisé (ex. "1.4.12.45") pour
 * accélérer les requêtes de ventilation (§6.7). Recommandation DBA : migrer
 * vers l'extension PostgreSQL `ltree` une fois le volume réel connu — voir
 * §5 de l'analyse technique. Une jointure récursive simple (parent/enfants)
 * suffit pour ce premier schéma.
 */
@Entity('localites')
@Index(['type', 'parentId'])
export class Localite {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  nom: string;

  @Column({ type: 'enum', enum: TypeLocalite })
  type: TypeLocalite;

  // Unicité partielle de facto : un index unique PostgreSQL classique ignore
  // déjà les NULL (NULL n'est jamais égal à NULL), donc les localités sans
  // codeSource — celles non issues d'un import — ne se bloquent jamais entre
  // elles. Voir la migration UniciteCodeSourceLocalites pour la contrepartie
  // en base existante.
  @Column({ nullable: true })
  @Index('IDX_localites_codeSource', { unique: true })
  codeSource: string; // code d'origine MFL/INS, pour rapprochement lors de la synchronisation

  @Column({ type: 'uuid', nullable: true })
  parentId: string | null;

  @ManyToOne(() => Localite, (localite) => localite.enfants, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'parentId' })
  parent: Localite | null;

  @OneToMany(() => Localite, (localite) => localite.parent)
  enfants: Localite[];

  @Column({ nullable: true })
  cheminHierarchique: string; // chemin matérialisé — préfigure une future colonne ltree

  @Column({
    type: 'geometry',
    spatialFeatureType: 'Point',
    srid: 4326,
    nullable: true,
  })
  geometrie: string | null; // centroïde ; polygone de zone à modéliser séparément si besoin

  // Aires de santé seulement (liste de la DOSTS) : commune de l'aire, utilisée pour les agents dont le
  // fichier n'en porte pas, et classification rural / semi-urbain / urbain.
  @Column({ type: 'varchar', nullable: true })
  commune: string | null;

  @Column({ type: 'varchar', nullable: true })
  classification: string | null;

  @Column({ type: 'date', nullable: true })
  validiteDebut: string | null;

  @Column({ type: 'date', nullable: true })
  validiteFin: string | null; // hiérarchie versionnée : ferme le nœud plutôt que de le supprimer

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
