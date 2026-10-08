import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Champs de base configurables : réglage de chaque champ (libellé, aide,
 * obligatoire, masquage, liste de valeurs), instantané des réglages dans chaque
 * version du formulaire, et précision d'une organisation « Autres ».
 */
export class ChampsBase1788600000000 implements MigrationInterface {
  name = 'ChampsBase1788600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "champs_base_config" (
         "cle" character varying(60) NOT NULL,
         "libelle" character varying(150) NULL,
         "libelleEn" character varying(150) NULL,
         "aide" character varying(300) NULL,
         "obligatoire" boolean NULL,
         "masque" boolean NOT NULL DEFAULT false,
         "options" jsonb NULL,
         "modifieParId" uuid NULL,
         "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
         CONSTRAINT "PK_champs_base_config" PRIMARY KEY ("cle")
       );`,
    );
    await queryRunner.query(
      `ALTER TABLE "formulaire_versions" ADD COLUMN IF NOT EXISTS "base" jsonb NOT NULL DEFAULT '[]';`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp_contrats" ADD COLUMN IF NOT EXISTS "organisationAutrePrecision" character varying(200) NULL;`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ascp_contrats" DROP COLUMN IF EXISTS "organisationAutrePrecision";`,
    );
    await queryRunner.query(
      `ALTER TABLE "formulaire_versions" DROP COLUMN IF EXISTS "base";`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS "champs_base_config";`);
  }
}
