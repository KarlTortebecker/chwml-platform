import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Communes dans le référentiel géographique (réunion du 09/10/2026) : nouveau
 * type de localité, rattachable à un arrondissement ou à un département, et
 * libellé de la commune sur la fiche.
 */
export class Communes1788700000000 implements MigrationInterface {
  name = 'Communes1788700000000';
  // ALTER TYPE ... ADD VALUE ne s'exécute pas dans une transaction.
  transaction = false as const;

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "localites_type_enum" ADD VALUE IF NOT EXISTS 'COMMUNE';`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp" ADD COLUMN IF NOT EXISTS "adresse_commune" character varying NULL;`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ascp" DROP COLUMN IF EXISTS "adresse_commune";`,
    );
    // Retirer une valeur d'énumération n'est pas possible sans recréer le type : laissée en place.
  }
}
