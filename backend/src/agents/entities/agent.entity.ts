import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

export enum Sexe { M = 'M', F = 'F' }
export enum StatutVie { VIVANT = 'VIVANT', DECEDE = 'DECEDE' }
export enum StatutActivite { ACTIF = 'ACTIF', INACTIF = 'INACTIF', SUSPENDU = 'SUSPENDU' }
export enum NiveauEtude {
  SANS = 'SANS',
  PRIMAIRE = 'PRIMAIRE',
  SECONDAIRE_1 = 'SECONDAIRE_1',
  SECONDAIRE_2 = 'SECONDAIRE_2',
  SUPERIEUR = 'SUPERIEUR',
}
export enum TypePiece { CNI = 'CNI', PASSEPORT = 'PASSEPORT', PERMIS = 'PERMIS', AUTRE = 'AUTRE' }

@Entity('agents')
export class Agent {
  // ── Section 1 : Identification ─────────────────────────────────────────────

  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index({ unique: true })
  @Column({ nullable: true })
  codeAscpNational: string;           // 1. Code ASCp national unique

  @Column({ nullable: true })
  codeAscpRegional: string;           // 2. Code régional

  @Column()
  nom: string;                        // 3. Nom

  @Column()
  prenom: string;                     // 4. Prénom(s)

  @Column({ type: 'date', nullable: true })
  dateNaissance: string;              // 5. Date de naissance

  @Column({ nullable: true })
  lieuNaissance: string;              // 6. Lieu de naissance

  @Column({ type: 'enum', enum: Sexe, nullable: true })
  sexe: Sexe;                         // 7. Sexe

  @Column({ type: 'enum', enum: StatutVie, default: StatutVie.VIVANT })
  statutVie: StatutVie;              // 8. Statut de vie

  @Column({ type: 'enum', enum: TypePiece, nullable: true })
  typePieceIdentite: TypePiece;      // 9. Type pièce d'identité

  @Column({ nullable: true })
  numeroPieceIdentite: string;        // 10. Numéro pièce d'identité

  @Column({ nullable: true })
  telephone: string;                  // 11. Téléphone principal

  @Column({ nullable: true })
  telephoneAlternatif: string;        // 12. Téléphone alternatif

  @Column({ nullable: true })
  email: string;                      // 13. Email

  // ── Section 2 : Localisation géographique ──────────────────────────────────

  @Column({ nullable: true })
  regionCode: string;                 // 14. Code région

  @Column({ nullable: true })
  region: string;                     // 15. Région

  @Column({ nullable: true })
  departementCode: string;            // 16. Code département

  @Column({ nullable: true })
  departement: string;                // 17. Département

  @Column({ nullable: true })
  arrondissementCode: string;         // 18. Code arrondissement

  @Column({ nullable: true })
  arrondissement: string;             // 19. Arrondissement

  @Column({ nullable: true })
  aireDeServiceCode: string;          // 20. Code aire de service

  @Column({ nullable: true })
  aireDeService: string;              // 21. Aire de service (FOSA de rattachement)

  @Column({ nullable: true })
  zoneDeResponsabilite: string;       // 22. Zone de responsabilité (village/quartier)

  @Column({ nullable: true })
  localiteResidence: string;          // 23. Localité de résidence

  @Column({ type: 'decimal', precision: 10, scale: 7, nullable: true })
  latitude: number;                   // 24. Latitude GPS

  @Column({ type: 'decimal', precision: 10, scale: 7, nullable: true })
  longitude: number;                  // 25. Longitude GPS

  // ── Section 3 : Formation & qualification ──────────────────────────────────

  @Column({ type: 'enum', enum: NiveauEtude, nullable: true })
  niveauEtude: NiveauEtude;          // 26. Niveau d'étude

  @Column({ nullable: true })
  specialiteFormation: string;        // 27. Spécialité de formation initiale

  @Column({ type: 'date', nullable: true })
  dateFormationInitiale: string;      // 28. Date formation initiale ASCp

  @Column({ nullable: true })
  structureFormation: string;         // 29. Structure ayant assuré la formation

  @Column({ type: 'date', nullable: true })
  dateDerniereFormation: string;      // 30. Date dernière formation de recyclage

  @Column({ nullable: true })
  themeDerniereFormation: string;     // 31. Thème dernière formation

  @Column({ default: false })
  formeEnSMNT: boolean;              // 32. Formé en Santé Maternelle et Néonatale

  @Column({ default: false })
  formeEnNutrition: boolean;         // 33. Formé en Nutrition

  @Column({ default: false })
  formeEnPaludisme: boolean;         // 34. Formé en Lutte contre le Paludisme

  @Column({ default: false })
  formeEnVIH: boolean;               // 35. Formé en VIH/SIDA

  @Column({ default: false })
  formeEnPF: boolean;                // 36. Formé en Planification Familiale

  @Column({ default: false })
  formeEnHygiene: boolean;           // 37. Formé en Hygiène/Assainissement

  // ── Section 4 : Statut & affiliation institutionnelle ──────────────────────

  @Column({ type: 'enum', enum: StatutActivite, default: StatutActivite.ACTIF })
  statutActivite: StatutActivite;    // 38. Statut d'activité

  @Column({ type: 'date', nullable: true })
  dateDebutService: string;           // 39. Date de début en service

  @Column({ type: 'date', nullable: true })
  dateFinService: string;             // 40. Date de fin de service (si inactif)

  @Column({ nullable: true })
  motifInactivite: string;            // 41. Motif inactivité/suspension

  @Column({ nullable: true })
  structureRattachement: string;      // 42. Structure de rattachement (FOSA)

  @Column({ nullable: true })
  codeStructureRattachement: string;  // 43. Code FOSA rattachement (DHIS2)

  @Column({ nullable: true })
  superviseurNom: string;             // 44. Nom du superviseur direct

  @Column({ nullable: true })
  superviseurTelephone: string;       // 45. Téléphone superviseur

  @Column({ default: false })
  salarie: boolean;                   // 46. Salarié (oui/non)

  @Column({ nullable: true })
  montantMensuel: string;             // 47. Montant mensuel (si salarié)

  @Column({ nullable: true })
  sourcefinancement: string;          // 48. Source de financement

  // ── Section 5 : Outils & logistique ────────────────────────────────────────

  @Column({ default: false })
  possedeSmartphone: boolean;        // 49. Possède un smartphone

  @Column({ nullable: true })
  imei: string;                       // 50. IMEI téléphone (si fourni)

  @Column({ nullable: true })
  applicationMobile: string;          // 51. Application mobile utilisée

  @Column({ default: false })
  possedeKitASBC: boolean;           // 52. Possède kit ASCp/ASBC

  @Column({ nullable: true })
  contenuKit: string;                 // 53. Contenu du kit (liste)

  @Column({ type: 'date', nullable: true })
  dateDerniereVisite: string;         // 54. Date dernière supervision/visite

  // ── Section 5b : Indicateurs de performance ────────────────────────────────

  @Column({ type: 'int', default: 0 })
  nombreMenagesEnregistres: number;  // 55. Nb ménages enregistrés dans la zone

  @Column({ type: 'int', default: 0 })
  nombreVisitesDomicile: number;     // 56. Nb visites à domicile (dernier trimestre)

  @Column({ type: 'int', default: 0 })
  nombreReferencesFaites: number;    // 57. Nb références faites vers FOSA

  @Column({ type: 'int', default: 0 })
  nombreSedancesCSC: number;         // 58. Nb séances CSC/CCC animées

  // ── Section 6 : Métadonnées ────────────────────────────────────────────────

  @Column({ nullable: true })
  sourceEnregistrement: string;      // 59. Source d'enregistrement (papier/digital/import)

  @Column({ nullable: true })
  agentSaisie: string;               // 60. Agent de saisie (UUID utilisateur)

  @Column({ nullable: true })
  agentValidation: string;           // 61. Agent de validation

  @Column({ type: 'date', nullable: true })
  dateValidation: string;            // 62. Date de validation

  @Column({ default: false })
  valide: boolean;                   // 63. Fiche validée

  @Column({ nullable: true })
  commentaires: string;              // 64. Commentaires libres

  @Column({ nullable: true })
  photoUrl: string;                  // 65. URL photo de profil

  @Column({ nullable: true })
  signatureUrl: string;              // 66. URL signature numérique

  @Column({ nullable: true })
  dhis2Uid: string;                  // 67. UID DHIS2 (interopérabilité)

  @Column({ nullable: true })
  openImisId: string;                // 68. ID openIMIS (assurance santé)

  @Column({ nullable: true })
  issFosaid: string;                 // 69. ID ISS FOSA (Integrated Supervision System)

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
