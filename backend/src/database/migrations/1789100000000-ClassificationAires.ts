import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Commune et classification (rural, semi-urbain, urbain) de chaque aire de santé, fournies par la
 * « Classification des aires de santé » du Dr Wasnyo (DOSTS). La commune de l'aire sert de commune
 * aux agents dont le fichier n'en porte pas.
 */
export class ClassificationAires1789100000000 implements MigrationInterface {
  name = 'ClassificationAires1789100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "localites" ADD COLUMN IF NOT EXISTS "commune" character varying NULL;`,
    );
    await queryRunner.query(
      `ALTER TABLE "localites" ADD COLUMN IF NOT EXISTS "classification" character varying NULL;`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "localites" DROP COLUMN IF EXISTS "classification";`,
    );
    await queryRunner.query(
      `ALTER TABLE "localites" DROP COLUMN IF EXISTS "commune";`,
    );
  }
}
