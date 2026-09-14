import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * §9 champs 23-26 — dénormalise département/district/arrondissement/aire de
 * santé sur `ascp`, au même titre que `adresse_region` (champ 22, déjà en
 * place). La cascade géographique (`adresse_quartier_id`, champ 27) reste la
 * source de vérité ; ces colonnes en clair évitent une remontée récursive
 * dans `Localite` pour chaque filtre/export statistique tant que l'import
 * MFL complet n'est pas en place (cf. docs/analyse-technique-modele-domaine-
 * ASCp.md §5).
 */
export class DenormalisationAdresseCascade1788050000000
  implements MigrationInterface
{
  name = 'DenormalisationAdresseCascade1788050000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "ascp"
        ADD COLUMN IF NOT EXISTS "adresse_departement" varchar NULL,
        ADD COLUMN IF NOT EXISTS "adresse_district" varchar NULL,
        ADD COLUMN IF NOT EXISTS "adresse_arrondissement" varchar NULL,
        ADD COLUMN IF NOT EXISTS "adresse_aire_sante" varchar NULL;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "ascp"
        DROP COLUMN IF EXISTS "adresse_aire_sante",
        DROP COLUMN IF EXISTS "adresse_arrondissement",
        DROP COLUMN IF EXISTS "adresse_district",
        DROP COLUMN IF EXISTS "adresse_departement";
    `);
  }
}
