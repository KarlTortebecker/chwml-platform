import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { EntiteCible } from './demande-modification.entity';

/**
 * Régime d'un attribut vis-à-vis du workflow de gouvernance (§10).
 *
 * - `DIRECT`      : modifiable sans approbation, même sur une fiche validée.
 * - `APPROBATION` : passe par une demande de modification examinée.
 * - `INTERDIT`    : ne peut être modifié ni directement ni par demande.
 */
export enum ModeGouvernance {
  DIRECT = 'DIRECT',
  APPROBATION = 'APPROBATION',
  INTERDIT = 'INTERDIT',
}

/**
 * Régime de gouvernance d'un attribut, décidé par le MINSANTE plutôt que figé
 * dans le code. Répond à une question que le cahier des charges laisse ouverte :
 * le §10 impose qu'une modification soit examinée « jusqu'au niveau des
 * attributs », sans dire quels attributs. Le changement de statut fonctionnel
 * (§9 champ 58) en est l'exemple type — l'exiger en approbation sécurise le
 * registre, l'autoriser en direct fluidifie le travail des équipes terrain.
 *
 * Un attribut absent de cette table suit le régime par défaut
 * (`APPROBATION` sur une fiche validée) : la table n'a besoin de contenir que
 * les exceptions.
 *
 * **Garde-fou** : ce paramétrage ne peut que *durcir* la règle, jamais
 * l'assouplir. Les attributs de gouvernance (validation, identifiant national,
 * traçabilité) restent interdits en dur — voir ATTRIBUTS_VERROUILLES dans
 * gouvernance-parametres.service.ts. Sans cette asymétrie, un administrateur
 * pourrait passer `valide` en APPROBATION et valider des fiches sans détenir
 * ASCP_VALIDATE, ce qui reconstituerait exactement l'escalade de privilège que
 * le workflow est censé empêcher.
 */
@Entity('parametres_gouvernance')
@Unique(['entiteType', 'attribut'])
export class ParametreGouvernance {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'enum', enum: EntiteCible })
  entiteType: EntiteCible;

  /** Chemin de propriété, ex. `statutFonctionnel` ou `adresse.region`. */
  @Column()
  attribut: string;

  @Column({ type: 'enum', enum: ModeGouvernance })
  mode: ModeGouvernance;

  /** Motif du choix, restitué dans l'écran d'administration. */
  @Column({ type: 'text', nullable: true })
  justification: string | null;

  @Column({ type: 'uuid', nullable: true })
  modifieParId: string | null;

  @UpdateDateColumn()
  updatedAt: Date;
}
