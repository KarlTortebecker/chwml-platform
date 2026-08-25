import { Column } from 'typeorm';

// Cahier des charges §9, champ 35 — valeurs fermées du niveau d'éducation atteint
export enum NiveauScolaire {
  NON_SCOLARISE = 'NON_SCOLARISE',
  CEPE = 'CEPE',
  BEPC = 'BEPC',
  PROBATOIRE = 'PROBATOIRE',
  BACCALAUREAT = 'BACCALAUREAT',
  BTS = 'BTS',
  LICENCE = 'LICENCE',
  MAITRISE = 'MAITRISE',
  DOCTORAT = 'DOCTORAT',
}

/**
 * Background professionnel (§9 section III, champs 35-42) — embedded comme
 * `Adresse` : toujours 1-1 avec ASCp, sans identité propre.
 */
export class BackgroundProfessionnel {
  @Column({
    type: 'enum',
    enum: NiveauScolaire,
    nullable: true,
    name: 'bgpro_niveau_scolaire',
  })
  niveauScolaire: NiveauScolaire | null;

  @Column({
    type: 'varchar',
    nullable: true,
    name: 'bgpro_profession_principale',
  })
  professionPrincipale: string | null;

  @Column({
    type: 'varchar',
    nullable: true,
    name: 'bgpro_lieu_travail_principal',
  })
  lieuTravailPrincipal: string | null;

  @Column({
    type: 'geometry',
    spatialFeatureType: 'Point',
    srid: 4326,
    nullable: true,
    name: 'bgpro_geolocalisation_travail',
  })
  geolocalisationTravail: string | null;

  @Column({
    type: 'text',
    array: true,
    default: [],
    name: 'bgpro_competences_informatiques',
  })
  competencesInformatiques: string[]; // cases à cocher (§9 champ 39)

  @Column({
    type: 'text',
    array: true,
    default: [],
    name: 'bgpro_competences_linguistiques',
  })
  competencesLinguistiques: string[]; // cases à cocher (§9 champ 40)

  @Column({
    type: 'varchar',
    nullable: true,
    name: 'bgpro_langue_locale_principale',
  })
  langueLocalePrincipale: string | null;

  @Column({
    type: 'varchar',
    nullable: true,
    name: 'bgpro_autres_langues_locales',
  })
  autresLanguesLocales: string | null; // §9 champ 42
}
