import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Reprise de la base nettoyée de la DOSTS (octobre 2026) :
 *  - trois catégories de l'outil de collecte, absentes du cahier des charges
 *    (distributeur communautaire, mentor communautaire TB, papa champion) ;
 *  - l'empreinte des sections importées, qui rend l'import rejouable sans
 *    réécrire les sections d'un agent dont le fichier n'a pas changé.
 */
export class ImportBaseDosts1788900000000 implements MigrationInterface {
  name = 'ImportBaseDosts1788900000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const valeur of [
      'DISTRIBUTEUR_COMMUNAUTAIRE',
      'MENTOR_COMMUNAUTAIRE_TB',
      'PAPA_CHAMPION',
    ]) {
      await queryRunner.query(
        `ALTER TYPE "ascp_categories_type_enum" ADD VALUE IF NOT EXISTS '${valeur}' BEFORE 'AUTRE'`,
      );
    }
    await queryRunner.query(
      `ALTER TABLE "ascp" ADD COLUMN IF NOT EXISTS "empreinteImport" character varying(64)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Une valeur d'énumération PostgreSQL ne se retire pas : les fiches qui la
    // portent la gardent. Seule la colonne d'empreinte est supprimée.
    await queryRunner.query(
      `ALTER TABLE "ascp" DROP COLUMN IF EXISTS "empreinteImport"`,
    );
  }
}
