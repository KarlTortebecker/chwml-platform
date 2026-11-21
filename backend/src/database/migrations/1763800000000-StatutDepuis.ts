import { MigrationInterface, QueryRunner } from 'typeorm';

/** Date d'entrée de la fiche dans son statut de validation actuel : sert à repérer les fiches non traitées après 10 jours ouvrables (POS-01). */
export class StatutDepuis1763800000000 implements MigrationInterface {
  name = 'StatutDepuis1763800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ascp" ADD COLUMN IF NOT EXISTS "statutDepuis" TIMESTAMP`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ascp" DROP COLUMN IF EXISTS "statutDepuis"`,
    );
  }
}
