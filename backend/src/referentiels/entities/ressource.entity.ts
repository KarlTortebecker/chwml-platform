import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

// Cahier des charges §9, champs 48 (équipements) et 49 (intrants/médicaments) :
// deux listes de cases à cocher quasi identiques dans leur usage — fusionnées
// ici derrière un attribut `categorie` (choix de modélisation n°5).
export enum CategorieRessource {
  EQUIPEMENT = 'EQUIPEMENT',
  INTRANT = 'INTRANT',
}

/**
 * Catalogue des équipements et intrants/médicaments pouvant être dotés à un
 * ASCp. Voir DotationRessource pour la table de dotation par ASCp.
 */
@Entity('ressources')
export class Ressource {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  nom: string;

  @Column({ type: 'enum', enum: CategorieRessource })
  categorie: CategorieRessource;
}
