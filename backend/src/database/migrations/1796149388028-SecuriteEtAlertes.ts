import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Journal d'audit des connexions (deux opérations de plus) ; reclassement des incidents et alerte « en retard »
 * envoyée une seule fois.
 */
export class SecuriteEtAlertes1796149388028 implements MigrationInterface {
  name = 'SecuriteEtAlertes1796149388028';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "incidents" ADD COLUMN IF NOT EXISTS "reclassements" jsonb`,
    );
    await queryRunner.query(
      `ALTER TABLE "incidents" ADD COLUMN IF NOT EXISTS "alerteRetardLe" TIMESTAMP`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."audit_log_operation_enum" ADD VALUE IF NOT EXISTS 'CONNEXION'`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."audit_log_operation_enum" ADD VALUE IF NOT EXISTS 'CONNEXION_ECHEC'`,
    );
  }

  // Une valeur d'énumération ne se retire pas sans recréer le type : les lignes de connexion sont d'abord supprimées.
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "audit_log" WHERE "operation" IN ('CONNEXION', 'CONNEXION_ECHEC')`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."audit_log_operation_enum" RENAME TO "audit_log_operation_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."audit_log_operation_enum" AS ENUM('INSERT', 'UPDATE', 'REMOVE')`,
    );
    await queryRunner.query(
      `ALTER TABLE "audit_log" ALTER COLUMN "operation" TYPE "public"."audit_log_operation_enum" USING "operation"::"text"::"public"."audit_log_operation_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."audit_log_operation_enum_old"`,
    );
    await queryRunner.query(
      `ALTER TABLE "incidents" DROP COLUMN IF EXISTS "alerteRetardLe"`,
    );
    await queryRunner.query(
      `ALTER TABLE "incidents" DROP COLUMN IF EXISTS "reclassements"`,
    );
  }
}
