import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import { OptionChamp } from '../champs-personnalises';

/**
 * Réglage d'un champ de base du formulaire (voir champs-base.ts). Une ligne
 * n'existe que pour un champ que l'administrateur a réglé ; sans ligne, le champ
 * garde le comportement du code.
 */
@Entity('champs_base_config')
export class ChampBaseConfig {
  /** Nom du champ dans le formulaire de saisie. */
  @PrimaryColumn({ type: 'varchar', length: 60 })
  cle: string;

  @Column({ type: 'varchar', length: 150, nullable: true })
  libelle: string | null;

  @Column({ type: 'varchar', length: 150, nullable: true })
  libelleEn: string | null;

  @Column({ type: 'varchar', length: 300, nullable: true })
  aide: string | null;

  /** `null` : comme le code (le formulaire d'origine ne rend aucun de ces champs obligatoire). */
  @Column({ type: 'boolean', nullable: true })
  obligatoire: boolean | null;

  @Column({ type: 'boolean', default: false })
  masque: boolean;

  /** Valeurs d'une liste qui remplace le texte libre ; `null` : texte libre. */
  @Column({ type: 'jsonb', nullable: true })
  options: OptionChamp[] | null;

  @Column({ type: 'uuid', nullable: true })
  modifieParId: string | null;

  @UpdateDateColumn()
  updatedAt: Date;
}
