import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Formulaire modifiable : champs personnalisés définis par l'administrateur,
 * historique des versions, et leurs valeurs sur la fiche (`champsPersonnalises`,
 * `versionFormulaire`).
 */
export class FormulaireModifiable1788500000000 implements MigrationInterface {
  name = 'FormulaireModifiable1788500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ascp" ADD COLUMN IF NOT EXISTS "champsPersonnalises" jsonb NOT NULL DEFAULT '{}';`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp" ADD COLUMN IF NOT EXISTS "versionFormulaire" integer NULL;`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_ascp_champsPersonnalises" ON "ascp" USING gin ("champsPersonnalises");`,
    );
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "champs_formulaire" (
         "id" uuid NOT NULL DEFAULT gen_random_uuid(),
         "cle" character varying(40) NOT NULL,
         "libelle" character varying(150) NOT NULL,
         "libelleEn" character varying(150) NULL,
         "aide" character varying(300) NULL,
         "section" character varying(20) NOT NULL,
         "type" character varying(20) NOT NULL,
         "obligatoire" boolean NOT NULL DEFAULT false,
         "valeurUnique" boolean NOT NULL DEFAULT false,
         "reporting" boolean NOT NULL DEFAULT false,
         "options" jsonb NOT NULL DEFAULT '[]',
         "condition" jsonb NULL,
         "ordre" integer NOT NULL DEFAULT 0,
         "actif" boolean NOT NULL DEFAULT true,
         "creeParId" uuid NULL,
         "modifieParId" uuid NULL,
         "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
         "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
         CONSTRAINT "PK_champs_formulaire" PRIMARY KEY ("id")
       );`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_champs_formulaire_cle" ON "champs_formulaire" ("cle");`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_champs_formulaire_actif" ON "champs_formulaire" ("actif");`,
    );
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "formulaire_versions" (
         "id" uuid NOT NULL DEFAULT gen_random_uuid(),
         "numero" integer NOT NULL,
         "changement" character varying(300) NOT NULL,
         "motif" text NULL,
         "definition" jsonb NOT NULL,
         "auteurId" uuid NOT NULL,
         "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
         CONSTRAINT "PK_formulaire_versions" PRIMARY KEY ("id")
       );`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_formulaire_versions_numero" ON "formulaire_versions" ("numero");`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "formulaire_versions";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "champs_formulaire";`);
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_ascp_champsPersonnalises";`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp" DROP COLUMN IF EXISTS "versionFormulaire";`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp" DROP COLUMN IF EXISTS "champsPersonnalises";`,
    );
  }
}
