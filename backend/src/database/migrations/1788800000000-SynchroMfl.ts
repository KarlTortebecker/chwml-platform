import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Synchronisation avec la MFL (S16) : journal des exécutions et colonnes de
 * rapprochement des formations sanitaires (identifiant DHIS2, GUID MFL, attributs
 * bruts, date de dernier passage).
 */
export class SynchroMfl1788800000000 implements MigrationInterface {
  name = 'SynchroMfl1788800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DO $$ BEGIN
         CREATE TYPE "synchros_mfl_mode_enum" AS ENUM ('COMPLET', 'INCREMENTAL');
       EXCEPTION WHEN duplicate_object THEN NULL; END $$;`,
    );
    await queryRunner.query(
      `DO $$ BEGIN
         CREATE TYPE "synchros_mfl_statut_enum" AS ENUM ('EN_COURS', 'REUSSIE', 'SIMULEE', 'ECHEC');
       EXCEPTION WHEN duplicate_object THEN NULL; END $$;`,
    );
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "synchros_mfl" (
         "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
         "mode" "synchros_mfl_mode_enum" NOT NULL,
         "statut" "synchros_mfl_statut_enum" NOT NULL,
         "depuis" TIMESTAMP WITH TIME ZONE,
         "debutLe" TIMESTAMP WITH TIME ZONE NOT NULL,
         "finLe" TIMESTAMP WITH TIME ZONE,
         "declencheePar" uuid,
         "rapport" jsonb,
         "erreur" text,
         "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
         CONSTRAINT "PK_synchros_mfl" PRIMARY KEY ("id")
       )`,
    );
    await queryRunner.query(
      `ALTER TABLE "structures_sanitaires"
         ADD COLUMN IF NOT EXISTS "mflId" character varying,
         ADD COLUMN IF NOT EXISTS "mflGuid" character varying,
         ADD COLUMN IF NOT EXISTS "attributsMfl" jsonb,
         ADD COLUMN IF NOT EXISTS "derniereSynchroMfl" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_structures_mflId"
         ON "structures_sanitaires" ("mflId") WHERE "mflId" IS NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_structures_mflId"`);
    await queryRunner.query(
      `ALTER TABLE "structures_sanitaires"
         DROP COLUMN IF EXISTS "derniereSynchroMfl",
         DROP COLUMN IF EXISTS "attributsMfl",
         DROP COLUMN IF EXISTS "mflGuid",
         DROP COLUMN IF EXISTS "mflId"`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS "synchros_mfl"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "synchros_mfl_statut_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "synchros_mfl_mode_enum"`);
  }
}
