import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * L'identifiant national d'un agent s'écrivait `ASCP-2026-000123` ; « ASCp » est
 * pourtant une catégorie d'agent (agent de santé communautaire polyvalent), pas
 * le nom du registre. Le préfixe devient `ASC`, la suite du code est inchangée.
 */
export class PrefixeCodeAsc1788400000000 implements MigrationInterface {
  name = 'PrefixeCodeAsc1788400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "ascp" SET "codeAscp" = 'ASC-' || substr("codeAscp", 6) WHERE "codeAscp" LIKE 'ASCP-%';`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "ascp" SET "codeAscp" = 'ASCP-' || substr("codeAscp", 5) WHERE "codeAscp" LIKE 'ASC-%';`,
    );
  }
}
