import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { StructureSanitaire } from '../../geographie/entities/structure-sanitaire.entity';
import { Adresse } from './adresse.embeddable';
import { BackgroundProfessionnel } from './background-professionnel.embeddable';
import { CategorieAscp } from './categorie-ascp.entity';
import { Affectation } from './affectation.entity';

// Cahier des charges §9, champ 8 — valeurs fermées
export enum Sexe {
  MASCULIN = 'MASCULIN',
  FEMININ = 'FEMININ',
}

// §9, champ 16
export enum StatutMatrimonial {
  CELIBATAIRE = 'CELIBATAIRE',
  MARIE = 'MARIE',
  MARIAGE_COUTUMIER = 'MARIAGE_COUTUMIER',
  UNION_LIBRE = 'UNION_LIBRE',
  DIVORCE = 'DIVORCE',
  SEPARE = 'SEPARE',
  VEUF = 'VEUF',
}

// §9, champ 18
export enum ConditionPhysique {
  NORMAL = 'NORMAL',
  HANDICAPE = 'HANDICAPE',
}

// §6.5 : « suivre l'évolution du statut des ASCp (actif, inactif, décédé) »
/**
 * Avancement d'une fiche dans la chaîne de validation (voir
 * ascp/validation-workflow.ts). `valide` reste le drapeau « validée à la DOSTS » :
 * il vaut vrai si et seulement si le statut est VALIDEE.
 */
export enum StatutValidation {
  BROUILLON = 'BROUILLON',
  SOUMISE = 'SOUMISE',
  ENREGISTREE = 'ENREGISTREE',
  CONFIRMEE = 'CONFIRMEE',
  VALIDEE = 'VALIDEE',
  A_CORRIGER = 'A_CORRIGER',
}

export enum StatutASC {
  ACTIF = 'ACTIF',
  INACTIF = 'INACTIF',
  DECEDE = 'DECEDE',
}

/**
 * Agent de Santé Communautaire polyvalent — agrégat racine du registre
 * CHWML (§9 section I du cahier des charges). Les sections II à V du
 * formulaire (localisation, background pro, formation, suivi/financement)
 * sont réparties sur les entités liées ci-dessous plutôt que sur des colonnes
 * à plat, voir docs/analyse-technique-modele-domaine-ASCp.md.
 *
 * `codeAscp` est le numéro d'identifiant unique national exigé par le §10
 * (« générer et attribuer un identifiant unique ASC selon une règle
 * paramétrable, et empêcher les doublons »). Il est renseigné après
 * insertion par le service, via la séquence Postgres `ascp_code_seq`
 * (voir migration InitExtensionsAndSequences) — pas par TypeORM directement.
 */
@Entity('ascp')
export class Ascp {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index({ unique: true, where: '"codeAscp" IS NOT NULL' })
  @Column({ nullable: true })
  codeAscp: string;

  @Column({ nullable: true })
  numeroMinfi: string;

  /**
   * Identifiant de la fiche dans le fichier source d'un import en masse
   * (matricule du fichier de la DOSTS). Il permet de rejouer l'import — fichier
   * test puis version finale — sans créer de doublon : la ligne retrouve sa
   * fiche. Jamais saisi à la main.
   */
  @Index({ unique: true, where: '"referenceExterne" IS NOT NULL' })
  @Column({ type: 'varchar', length: 100, nullable: true })
  referenceExterne: string | null;

  /**
   * Empreinte des sections II à V telles que le dernier import les a écrites.
   * Rejouer le même fichier ne les réécrit pas (pas de « modification » vide au
   * journal), et une correction faite à l'écran depuis n'est pas écrasée tant que
   * le fichier, lui, ne change pas pour cet agent. Jamais exposée ni saisie.
   */
  @Column({ type: 'varchar', length: 64, nullable: true, select: false })
  empreinteImport: string | null;

  @Index({ unique: true, where: '"numeroCNI" IS NOT NULL' })
  @Column({ nullable: true })
  numeroCNI: string;

  @Column({ type: 'date', nullable: true })
  dateDelivranceCNI: string | null;

  @Column()
  nomComplet: string;

  @Column({ nullable: true })
  prenom: string;

  @Column({ nullable: true })
  petitNomLocal: string;

  @Column({ type: 'date', nullable: true })
  dateNaissance: string | null;

  @Column({ type: 'enum', enum: Sexe, nullable: true })
  sexe: Sexe | null;

  @Column({ nullable: true })
  telephone: string;

  @Column({ nullable: true })
  telephoneSecondaire: string;

  @Column({ nullable: true })
  email: string;

  @Column({ nullable: true })
  villeNaissance: string;

  @Column({ nullable: true })
  regionNaissance: string;

  @Column({ nullable: true })
  nomMere: string;

  @Column({ nullable: true })
  regionOrigineDuPere: string;

  @Column({ type: 'enum', enum: StatutMatrimonial, nullable: true })
  statutMatrimonial: StatutMatrimonial | null;

  @Column({ type: 'int', nullable: true })
  nombreEnfants: number | null;

  @Column({ type: 'enum', enum: ConditionPhysique, nullable: true })
  conditionPhysique: ConditionPhysique | null;

  @Column({ nullable: true })
  photoUrl: string; // référence vers un stockage objet — pas de blob en base (recommandation DBA)

  @Column({ type: 'enum', enum: StatutASC, default: StatutASC.ACTIF })
  statutFonctionnel: StatutASC;

  @Column({ type: 'date', nullable: true })
  dateEffetStatut: string | null;

  @Column(() => Adresse, { prefix: false })
  adresse: Adresse;

  @Column(() => BackgroundProfessionnel, { prefix: false })
  backgroundProfessionnel: BackgroundProfessionnel;

  // §9 champ 56 — « BESOINS EN RENFORCEMENT DE CAPACITES » (Oui/Non, non
  // obligatoire). Nullable pour distinguer « Non » d'une absence de réponse ;
  // les modules souhaités du champ 57 vivent dans BesoinRenforcement.
  @Column({ type: 'boolean', nullable: true })
  besoinRenforcement: boolean | null;

  @Column({ type: 'uuid', nullable: true })
  structureRattachementActuelleId: string | null;

  @ManyToOne(() => StructureSanitaire, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'structureRattachementActuelleId' })
  structureRattachementActuelle: StructureSanitaire | null;
  // FOSA courante dénormalisée pour la lecture rapide (recherche/dashboard) ;
  // l'historique complet des rattachements vit dans Affectation.

  @OneToMany(() => CategorieAscp, (categorie) => categorie.ascp)
  categories: CategorieAscp[];

  @OneToMany(() => Affectation, (affectation) => affectation.ascp)
  affectations: Affectation[];

  /**
   * Identifiant de création généré par le client (saisie hors ligne, PWA). Il
   * rend la création idempotente : si la réponse d'un POST est perdue et que
   * l'application le rejoue à la reconnexion, le serveur renvoie la fiche déjà
   * créée au lieu d'en produire une seconde.
   */
  @Index({ unique: true, where: '"clientRef" IS NOT NULL' })
  @Column({ type: 'uuid', nullable: true })
  clientRef: string | null;

  @Column({ type: 'uuid', nullable: true })
  creeParId: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'creeParId' })
  creePar: User | null;

  /**
   * Fiche absorbée par une fusion de doublons : renseignée, elle désigne la
   * fiche conservée. La fiche reste en base — le §10 impose un cycle de vie
   * « sans suppression physique » et la conservation de l'historique « y
   * compris les fusions » — mais elle sort du registre courant (voir
   * AscpService.findAll).
   */
  @Column({ type: 'uuid', nullable: true })
  fusionneVersId: string | null;

  /**
   * Valeurs des champs ajoutés au formulaire par l'administrateur (voir le module
   * `formulaire`), clé du champ → valeur. Rien ne se perd quand un champ est
   * désactivé : la valeur reste ici.
   */
  @Column({ type: 'jsonb', default: () => "'{}'" })
  champsPersonnalises: Record<string, unknown>;

  /** Version du formulaire en vigueur au dernier enregistrement des champs personnalisés. */
  @Column({ type: 'int', nullable: true })
  versionFormulaire: number | null;

  @Column({ type: 'boolean', default: false })
  valide: boolean;

  @Column({
    type: 'varchar',
    length: 20,
    default: StatutValidation.BROUILLON,
  })
  statutValidation: StatutValidation;

  /** Date d'entrée dans le statut de validation actuel (null = avant le suivi : on retient `updatedAt`). */
  @Column({ type: 'timestamp', nullable: true })
  statutDepuis: Date | null;

  /** Motif du dernier rejet, affiché à l'auteur de la fiche (statut A_CORRIGER). */
  @Column({ type: 'text', nullable: true })
  motifRejet: string | null;

  @Column({ type: 'uuid', nullable: true })
  valideParId: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'valideParId' })
  validePar: User | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  // TODO(sécurité) : chiffrement colonne (pgcrypto) sur numeroCNI et
  // telephone — voir docs/analyse-technique-modele-domaine-ASCp.md §5.
  // Reporté : demande une décision de gestion de clé avant implémentation.
}
