import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Objets Postgres qui ne peuvent pas être dérivés des entités TypeORM :
 * extensions et séquence de génération du code ASCp.
 *
 * - postgis   : déjà activable manuellement (README, étape 5) — cette
 *               migration le rend reproductible sur tout environnement.
 * - pg_trgm   : recherche floue / dédoublonnage (§6.3), recommandation DBA —
 *               voir docs/analyse-technique-modele-domaine-ASCp.md §5.
 * - ascp_code_seq : séquence utilisée par AscpService.genererCodeAscp() pour
 *               le numéro d'identifiant unique national (§10), garantissant
 *               l'unicité sous écritures concurrentes.
 */
export class InitExtensionsAndSequences1755014400000 implements MigrationInterface {
  name = 'InitExtensionsAndSequences1755014400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS postgis;`);
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pg_trgm;`);
    await queryRunner.query(
      `CREATE SEQUENCE IF NOT EXISTS ascp_code_seq START WITH 1 INCREMENT BY 1;`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP SEQUENCE IF EXISTS ascp_code_seq;`);
    await queryRunner.query(`DROP EXTENSION IF EXISTS pg_trgm;`);
    // postgis n'est volontairement pas désactivée au rollback (dépendance
    // large, potentiellement utilisée par d'autres colonnes geometry).
  }
}
