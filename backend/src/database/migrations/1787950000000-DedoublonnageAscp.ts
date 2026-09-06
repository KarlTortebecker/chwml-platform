import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Dédoublonnage des fiches ASCp — §10 « Gestion des ASC », exigence
 * obligatoire : « détecter, proposer et traiter les doublons d'ASC ».
 *
 * L'extension `pg_trgm` est déjà créée par la migration initiale ; on ajoute
 * ici les index GIN qui la rendent exploitable. Sans eux, la recherche de
 * similarité dégénère en produit cartésien : sur les ~32 000 fiches du jeu de
 * reprise, cela représente un demi-milliard de comparaisons par balayage.
 */
export class DedoublonnageAscp1787950000000 implements MigrationInterface {
  name = 'DedoublonnageAscp1787950000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ascp" ADD COLUMN IF NOT EXISTS "fusionneVersId" uuid NULL;`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_ascp_fusionneVersId" ON "ascp" ("fusionneVersId");`,
    );

    await queryRunner.query(`
      ALTER TABLE "ascp_doublons_candidats"
        ADD COLUMN IF NOT EXISTS "conserveId" uuid NULL,
        ADD COLUMN IF NOT EXISTS "traiteParId" uuid NULL,
        ADD COLUMN IF NOT EXISTS "dateTraitement" TIMESTAMP NULL,
        ADD COLUMN IF NOT EXISTS "commentaire" text NULL;
    `);

    // Index de similarité sur les deux colonnes servant au rapprochement par
    // nom (§10 : « similarité nom/prénom »).
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_ascp_nomComplet_trgm" ON "ascp" USING GIN ("nomComplet" gin_trgm_ops);`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_ascp_prenom_trgm" ON "ascp" USING GIN ("prenom" gin_trgm_ops);`,
    );
    // Rapprochements exacts : téléphone et CNI sont les critères les plus
    // discriminants du §10, ils doivent être indexés pour la jointure.
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_ascp_telephone" ON "ascp" ("telephone");`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_ascp_telephone";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_ascp_prenom_trgm";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_ascp_nomComplet_trgm";`);
    await queryRunner.query(`
      ALTER TABLE "ascp_doublons_candidats"
        DROP COLUMN IF EXISTS "commentaire",
        DROP COLUMN IF EXISTS "dateTraitement",
        DROP COLUMN IF EXISTS "traiteParId",
        DROP COLUMN IF EXISTS "conserveId";
    `);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_ascp_fusionneVersId";`);
    await queryRunner.query(
      `ALTER TABLE "ascp" DROP COLUMN IF EXISTS "fusionneVersId";`,
    );
  }
}
