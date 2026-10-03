import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Chaîne de validation à trois étapes (manuel de gouvernance, POS-01) :
 * avancement de la fiche (`statutValidation`), motif du dernier rejet, et
 * trois nouvelles actions d'audit. Les fiches déjà validées passent à VALIDEE,
 * les autres à BROUILLON : aucune n'est promue sans que ses trois étapes aient
 * été franchies.
 */
export class ChaineValidation1788200000000 implements MigrationInterface {
  name = 'ChaineValidation1788200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ascp" ADD COLUMN IF NOT EXISTS "statutValidation" character varying(20) NOT NULL DEFAULT 'BROUILLON';`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp" ADD COLUMN IF NOT EXISTS "motifRejet" text NULL;`,
    );
    await queryRunner.query(
      `UPDATE "ascp" SET "statutValidation" = 'VALIDEE' WHERE "valide" = true AND "statutValidation" = 'BROUILLON';`,
    );
    for (const valeur of ['SOUMISSION', 'ENREGISTREMENT', 'CONFIRMATION']) {
      await queryRunner.query(
        `ALTER TYPE "ascp_audit_log_action_enum" ADD VALUE IF NOT EXISTS '${valeur}';`,
      );
    }
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_ascp_statutValidation" ON "ascp" ("statutValidation");`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_ascp_statutValidation";`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp" DROP COLUMN IF EXISTS "motifRejet";`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp" DROP COLUMN IF EXISTS "statutValidation";`,
    );
    // Les valeurs ajoutées à l'enum d'audit ne se retirent pas proprement sous
    // PostgreSQL ; elles restent, inoffensives.
  }
}
