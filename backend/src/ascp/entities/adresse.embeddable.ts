import { Column } from 'typeorm';

/**
 * Adresse de résidence de l'ASCp (§9, champs 22-27 + 33) — value object
 * intégré (embedded) plutôt qu'une table séparée : toujours 1-1 avec ASCp,
 * toujours chargé avec le profil, sans identité ni cycle de vie propres.
 * Le rattachement région/département/district/arrondissement/aire de santé
 * s'obtient en remontant la hiérarchie depuis `quartier` (choix de
 * modélisation n°1, voir docs/analyse-technique-modele-domaine-ASCp.md).
 */
export class Adresse {
  @Column({ type: 'uuid', nullable: true, name: 'adresse_quartier_id' })
  quartierId: string | null; // FK logique vers Localite (type QUARTIER) — pas de relation TypeORM sur un embedded

  @Column({ type: 'varchar', nullable: true, name: 'adresse_region' })
  region: string | null; // dénormalisé pour stats/filtrage avant import MFL complet

  @Column({
    type: 'varchar',
    nullable: true,
    name: 'adresse_quartier_domicile',
  })
  quartierDomicile: string | null; // libellé en clair, pour affichage/recherche sans jointure

  @Column({
    type: 'geometry',
    spatialFeatureType: 'Point',
    srid: 4326,
    nullable: true,
    name: 'adresse_geolocalisation',
  })
  geolocalisationDomicile: string | null;
}
