import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';

/**
 * Accord de partage de données avec un partenaire (CHAI, ONG, confessions
 * religieuses…) — proposition technique §5 : « Consultation restreinte selon
 * convention de partage, export agrégé non nominatif ».
 *
 * Le diagramme de domaine relie cette entité à `Role`, mais `Role` reste un
 * simple enum sur `User` dans cette itération (auth existante non modifiée —
 * voir la question posée avant ce lot de travail). `perimetreAcces` /
 * `champsExclus` portent donc la restriction en attendant une éventuelle
 * table Role dédiée — à suivre dans les décisions ouvertes de l'analyse
 * technique.
 */
@Entity('accords_partage')
export class AccordPartage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  partenaire: string;

  @Column({ type: 'text' })
  perimetreAcces: string;

  @Column({ type: 'date' })
  dateSignature: string;

  @Column({ type: 'text', nullable: true })
  champsExclus: string | null;

  @CreateDateColumn()
  createdAt: Date;
}
