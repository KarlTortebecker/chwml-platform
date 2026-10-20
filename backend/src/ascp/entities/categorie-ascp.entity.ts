import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Ascp } from './ascp.entity';

// Cahier des charges §9, champ 19 — un ASCp peut cumuler plusieurs catégories
export enum TypeCategorieAscp {
  ASCP = 'ASCP',
  ACCRA = 'ACCRA',
  APS = 'APS',
  PERE_EDUCATEUR = 'PERE_EDUCATEUR',
  MERE_NAVIGATEUR = 'MERE_NAVIGATEUR',
  RELAIS_COMMUNAUTAIRE = 'RELAIS_COMMUNAUTAIRE',
  // Choix de l'outil de collecte de la DOSTS, absents du cahier des charges mais
  // portés par plus de 2 000 agents de la base nettoyée (octobre 2026).
  DISTRIBUTEUR_COMMUNAUTAIRE = 'DISTRIBUTEUR_COMMUNAUTAIRE',
  MENTOR_COMMUNAUTAIRE_TB = 'MENTOR_COMMUNAUTAIRE_TB',
  PAPA_CHAMPION = 'PAPA_CHAMPION',
  AUTRE = 'AUTRE',
}

/**
 * Catégorie(s) d'appartenance d'un agent communautaire, avec année de début
 * et de fin par catégorie (§9, champs 19-20). Un même ASCp peut cumuler
 * plusieurs lignes (ex. ASCp puis ACCRA).
 */
@Entity('ascp_categories')
@Index(['ascpId'])
export class CategorieAscp {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  ascpId: string;

  @ManyToOne(() => Ascp, (ascp) => ascp.categories, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ascpId' })
  ascp: Ascp;

  @Column({ type: 'enum', enum: TypeCategorieAscp })
  type: TypeCategorieAscp;

  @Column({ type: 'date', nullable: true })
  anneeDebut: string | null;

  @Column({ type: 'date', nullable: true })
  anneeFin: string | null;

  /**
   * Précision de la catégorie « Autre » telle que l'a écrite l'agent ou l'outil de collecte
   * (« Mobilisateur », « Infirmière »…). Conservée pour que la DOSTS puisse décider quelles
   * catégories ajouter, au lieu de la perdre dans un « Autre » muet.
   */
  @Column({ type: 'varchar', length: 200, nullable: true })
  precisionAutre: string | null;
}
