import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Tables du journal d'audit applicatif (audit/audit.subscriber.ts) :
 *
 * - audit_log      : table générique polymorphe (entite/entiteId) pour les
 *                    entités RBAC (User, Role, Permission, RolePermission,
 *                    UserRoleAssignment, Menu) — voir audit/entites-auditees.ts.
 * - ascp_audit_log : table dédiée à FK réelle pour l'agrégat ASCp (décision
 *                    DBA déjà documentée sur l'entité elle-même). Elle
 *                    existait déjà (ascp/entities/ascp-audit-log.entity.ts)
 *                    mais n'avait jamais eu de migration — sa table n'existait
 *                    qu'en mode `synchronize` (absent en production, où
 *                    synchronize=false). Cette migration comble ce trou.
 *
 * pgcrypto est activée pour gen_random_uuid() : les autres tables de ce
 * schéma reposent sur @PrimaryGeneratedColumn('uuid') sans qu'aucune
 * migration n'ait jusqu'ici déclaré l'extension nécessaire (schéma géré par
 * `synchronize` en dev) — on la rend explicite ici pour que cette migration
 * soit autonome en production.
 */
export class CreateAuditTables1787472711193 implements MigrationInterface {
  name = 'CreateAuditTables1787472711193';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto;`);

    await queryRunner.query(
      `CREATE TYPE "audit_log_operation_enum" AS ENUM ('INSERT', 'UPDATE', 'REMOVE');`,
    );
    await queryRunner.query(`
      CREATE TABLE "audit_log" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "entite" varchar(100) NOT NULL,
        "entiteId" varchar NOT NULL,
        "operation" "audit_log_operation_enum" NOT NULL,
        "utilisateurId" uuid NULL,
        "horodatage" timestamp NOT NULL DEFAULT now(),
        "avant" jsonb NULL,
        "apres" jsonb NULL,
        CONSTRAINT "FK_audit_log_utilisateur" FOREIGN KEY ("utilisateurId")
          REFERENCES "users"("id") ON DELETE RESTRICT
      );
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_audit_log_entite_entiteId_horodatage" ON "audit_log" ("entite", "entiteId", "horodatage");`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_audit_log_utilisateurId_horodatage" ON "audit_log" ("utilisateurId", "horodatage");`,
    );

    await queryRunner.query(
      `CREATE TYPE "ascp_audit_log_action_enum" AS ENUM ('CREATION', 'MODIFICATION', 'SUPPRESSION_LOGIQUE');`,
    );
    await queryRunner.query(`
      CREATE TABLE "ascp_audit_log" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "ascpId" uuid NOT NULL,
        "action" "ascp_audit_log_action_enum" NOT NULL,
        "utilisateurId" uuid NULL,
        "horodatage" timestamp NOT NULL DEFAULT now(),
        "anciennesValeurs" jsonb NULL,
        "nouvellesValeurs" jsonb NULL,
        CONSTRAINT "FK_ascp_audit_log_ascp" FOREIGN KEY ("ascpId")
          REFERENCES "ascp"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_ascp_audit_log_utilisateur" FOREIGN KEY ("utilisateurId")
          REFERENCES "users"("id") ON DELETE RESTRICT
      );
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_ascp_audit_log_ascpId_horodatage" ON "ascp_audit_log" ("ascpId", "horodatage");`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "ascp_audit_log";`);
    await queryRunner.query(
      `DROP TYPE IF EXISTS "ascp_audit_log_action_enum";`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS "audit_log";`);
    await queryRunner.query(`DROP TYPE IF EXISTS "audit_log_operation_enum";`);
  }
}
