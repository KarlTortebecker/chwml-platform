import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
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
