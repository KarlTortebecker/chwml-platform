import { MigrationInterface, QueryRunner } from 'typeorm';

/** Date de dernière connexion d'un compte : sert à signaler les comptes inactifs depuis plus de 90 jours (POS-05). */
export class DerniereConnexion1763700000000 implements MigrationInterface {
  name = 'DerniereConnexion1763700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "derniereConnexion" TIMESTAMP`,
    );
    // Les comptes existants n'ont pas d'historique de connexion : sans cela, tous ceux créés il y a plus de 90 jours
    // seraient signalés inactifs dès le déploiement. Le délai de 90 jours court donc à partir de la mise en service.
    await queryRunner.query(
      `UPDATE "users" SET "derniereConnexion" = now() WHERE "actif" = true AND "derniereConnexion" IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" DROP COLUMN IF EXISTS "derniereConnexion"`,
    );
  }
}
