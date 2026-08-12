import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

/**
 * Catalogue des modules de formation ASCp (cahier des charges §9, note sous
 * la question 44 : liste de base des modules — généralités, PCIMEc, WASH,
 * nutrition, VBG, surveillance communautaire, etc.). Table de référence,
 * distincte de ValidationModule qui trace la validation par un ASCp donné.
 */
@Entity('modules_formation')
export class ModuleFormation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  libelle: string;

  @Column({ nullable: true })
  categorie: string;
}
