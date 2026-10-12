import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { Localite } from './localite.entity';

// Cahier des charges §9, champ 29 — nature juridique de la FOSA
export enum CategorieStructure {
  PUBLIC = 'PUBLIC',
  PRIVEE = 'PRIVEE',
}

/**
 * Formation sanitaire (FOSA) de rattachement — champs 28 à 32 du cahier des
 * charges. Extraite de la MFL (Master Facility List) : donnée de référence
 * synchronisée, pas saisie localement dans CHWML.
 */
@Entity('structures_sanitaires')
export class StructureSanitaire {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ nullable: true })
  codeMfl: string; // identifiant MFL, clé de rapprochement lors de la synchronisation

  /** Identifiant DHIS2 de l'unité dans l'export de la MFL (`Id`), distinct du code `OU014L044`. */
  @Column({ type: 'varchar', nullable: true })
  @Index('IDX_structures_mflId', { unique: true, where: '"mflId" IS NOT NULL' })
  mflId: string | null;

  /** Identifiant MFL (GUID) porté en attribut par l'export ; non exploité tant qu'on ignore lequel fait foi. */
  @Column({ type: 'varchar', nullable: true })
  mflGuid: string | null;

  /** Attributs bruts de la MFL (statut, catégorie, tutelle, type, légalité, suspension…) et chaîne hiérarchique. */
  @Column({ type: 'jsonb', nullable: true })
  attributsMfl: Record<string, unknown> | null;

  @Column({ type: 'timestamptz', nullable: true })
  derniereSynchroMfl: Date | null;

  @Column()
  nom: string;

  @Column({ nullable: true })
  niveau: string; // niveau de la FOSA (CSI, CMA, hôpital de district…)

  @Column({ type: 'enum', enum: CategorieStructure, nullable: true })
  categorie: CategorieStructure;

  @Column({ nullable: true })
  statut: string;

  @Column({ type: 'uuid', nullable: true })
  localiteId: string | null;

  @ManyToOne(() => Localite, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'localiteId' })
  localite: Localite | null; // quartier de la FOSA ; l'aire de santé/district s'obtient en remontant la hiérarchie

  @Column({
    type: 'geometry',
    spatialFeatureType: 'Point',
    srid: 4326,
    nullable: true,
  })
  geolocalisation: string | null;

  @Column({ type: 'date', nullable: true })
  validiteFin: string | null; // désactivation sans suppression physique (§10 « ajouter, modifier, désactiver »)

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
