import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Synchronisation hors ligne (PWA) : identifiant de création généré côté
 * client, pour que le rejeu d'un POST perdu ne crée pas de doublon.
 * L'index est partiel — les fiches existantes n'ont pas de `clientRef`.
 */
export class AscpClientRef1788100000000 implements MigrationInterface {
  name = 'AscpClientRef1788100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ascp" ADD COLUMN IF NOT EXISTS "clientRef" uuid NULL;`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_ascp_clientRef" ON "ascp" ("clientRef") WHERE "clientRef" IS NOT NULL;`,
    );
    // Curseur de la synchronisation incrémentale (GET /ascp/sync) : tri par
    // (updatedAt, id), sans lui chaque page rebalaierait toute la table.
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_ascp_updatedAt_id" ON "ascp" ("updatedAt", "id");`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_ascp_updatedAt_id";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_ascp_clientRef";`);
    await queryRunner.query(
      `ALTER TABLE "ascp" DROP COLUMN IF EXISTS "clientRef";`,
    );
  }
}
