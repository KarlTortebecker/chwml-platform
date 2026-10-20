import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Précision de la catégorie « Autre » : la base nettoyée de la DOSTS la porte pour près de
 * 3 800 agents (« Distributeur communautaire », « ASC », « Mobilisateur »…).
 */
export class PrecisionCategorie1789000000000 implements MigrationInterface {
  name = 'PrecisionCategorie1789000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ascp_categories" ADD COLUMN IF NOT EXISTS "precisionAutre" character varying(200) NULL;`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ascp_categories" DROP COLUMN IF EXISTS "precisionAutre";`,
    );
  }
}
