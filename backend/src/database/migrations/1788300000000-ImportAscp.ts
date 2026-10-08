import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Import en masse des agents : identifiant de la ligne dans le fichier source
 * (`referenceExterne`, pour rejouer un import sans doublon) et table de suivi
 * des lots (`imports_ascp`).
 */
export class ImportAscp1788300000000 implements MigrationInterface {
  name = 'ImportAscp1788300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ascp" ADD COLUMN IF NOT EXISTS "referenceExterne" character varying(100) NULL;`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_ascp_referenceExterne" ON "ascp" ("referenceExterne") WHERE "referenceExterne" IS NOT NULL;`,
    );
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "imports_ascp" (
         "id" uuid NOT NULL DEFAULT gen_random_uuid(),
         "nomFichier" character varying(255) NOT NULL,
         "mode" character varying(20) NOT NULL,
         "simulation" boolean NOT NULL DEFAULT false,
         "valider" boolean NOT NULL DEFAULT false,
         "statut" character varying(20) NOT NULL DEFAULT 'EN_COURS',
         "total" integer NOT NULL DEFAULT 0,
         "traitees" integer NOT NULL DEFAULT 0,
         "creees" integer NOT NULL DEFAULT 0,
         "misesAJour" integer NOT NULL DEFAULT 0,
         "inchangees" integer NOT NULL DEFAULT 0,
         "ignorees" integer NOT NULL DEFAULT 0,
         "rejetees" integer NOT NULL DEFAULT 0,
         "avertissements" integer NOT NULL DEFAULT 0,
         "rapport" jsonb NOT NULL DEFAULT '[]',
         "rapportTronque" boolean NOT NULL DEFAULT false,
         "colonnesReconnues" jsonb NOT NULL DEFAULT '[]',
         "colonnesIgnorees" jsonb NOT NULL DEFAULT '[]',
         "erreur" text NULL,
         "creeParId" uuid NOT NULL,
         "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
         "termineLe" TIMESTAMP WITH TIME ZONE NULL,
         CONSTRAINT "PK_imports_ascp" PRIMARY KEY ("id")
       );`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_imports_ascp_statut" ON "imports_ascp" ("statut");`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "imports_ascp";`);
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_ascp_referenceExterne";`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp" DROP COLUMN IF EXISTS "referenceExterne";`,
    );
  }
}
