import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import {
  ConditionChamp,
  OptionChamp,
  SectionFormulaire,
  TypeChamp,
} from '../champs-personnalises';

/**
 * Un champ ajouté au formulaire de la fiche ASC par l'administrateur. Sa valeur,
 * pour chaque fiche, vit dans `ascp.champsPersonnalises` sous la clé `cle`.
 *
 * Un champ n'est jamais supprimé : le désactiver le retire du formulaire mais
 * conserve les données, qui restent consultables (décision DOSTS du 07/10/2026).
 */
@Entity('champs_formulaire')
export class ChampFormulaire {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** Identifiant stable, choisi à la création et jamais modifié ; clé dans le JSON de la fiche. */
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 40 })
  cle: string;

  @Column({ type: 'varchar', length: 150 })
  libelle: string;

  @Column({ type: 'varchar', length: 150, nullable: true })
  libelleEn: string | null;

  /** Aide affichée sous le champ. */
  @Column({ type: 'varchar', length: 300, nullable: true })
  aide: string | null;

  @Column({ type: 'varchar', length: 20 })
  section: SectionFormulaire;

  @Column({ type: 'varchar', length: 20 })
  type: TypeChamp;

  @Column({ type: 'boolean', default: false })
  obligatoire: boolean;

  /** Deux fiches ne peuvent pas porter la même valeur. */
  @Column({ type: 'boolean', default: false })
  valeurUnique: boolean;

  /** « Destiné au reporting » : le champ peut alimenter les tableaux de bord et les exports. */
  @Column({ type: 'boolean', default: false })
  reporting: boolean;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  options: OptionChamp[];

  /** Le champ ne s'affiche que si un autre champ prend certaines valeurs. */
  @Column({ type: 'jsonb', nullable: true })
  condition: ConditionChamp | null;

  @Column({ type: 'int', default: 0 })
  ordre: number;

  @Index()
  @Column({ type: 'boolean', default: true })
  actif: boolean;

  @Column({ type: 'uuid', nullable: true })
  creeParId: string | null;

  @Column({ type: 'uuid', nullable: true })
  modifieParId: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
