import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Index de la liste du registre : ordre par défaut, et recherche par code.
 *
 * Ordre par défaut (création décroissante, puis identifiant), limité aux fiches
 * non fusionnées. Sans lui, chaque page de la liste triait tout le registre : avec 38 000 fiches, la base saturait
 * plusieurs cœurs à partir de quelques dizaines d'utilisateurs. Comme les autres index de recherche de `ascp`, il
 * n'est décrit que par une migration (TypeORM ne sait pas exprimer DESC NULLS LAST ni la condition partielle) ; la CI
 * le tolère dans sa comparaison du schéma.
 */
export class IndexListeRegistre1796235000000 implements MigrationInterface {
  name = 'IndexListeRegistre1796235000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_ascp_liste_defaut" ON "ascp" ("createdAt" DESC NULLS LAST, "id" ASC) WHERE "fusionneVersId" IS NULL`,
    );
    // La recherche texte porte sur le nom, le prénom ET le code : sans index sur le code, la base ne peut pas utiliser
    // ceux du nom et du prénom (condition OR) et parcourt toute la table.
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_ascp_codeAscp_trgm" ON "ascp" USING GIN ("codeAscp" gin_trgm_ops)`,
    );
    // Servir une photo retrouve les fiches qui la référencent.
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_ascp_photoUrl" ON "ascp" ("photoUrl") WHERE "photoUrl" IS NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_ascp_photoUrl"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_ascp_codeAscp_trgm"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_ascp_liste_defaut"`);
  }
}
