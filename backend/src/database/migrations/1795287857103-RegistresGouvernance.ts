import { MigrationInterface, QueryRunner } from 'typeorm';

export class RegistresGouvernance1795287857103 implements MigrationInterface {
  name = 'RegistresGouvernance1795287857103';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Le serveur de test crée son schéma depuis les entités (synchronize) : les tables peuvent déjà exister.
    if (
      (await queryRunner.hasTable('incidents')) &&
      (await queryRunner.hasTable('formations_utilisateurs'))
    )
      return;
    await queryRunner.query(
      `CREATE TABLE "incidents" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "numero" SERIAL NOT NULL, "titre" character varying(200) NOT NULL, "description" text NOT NULL, "categorie" character varying(20) NOT NULL, "gravite" character varying(10), "statut" character varying(20) NOT NULL DEFAULT 'SIGNALE', "signalePar" character varying(200) NOT NULL, "signaleLe" TIMESTAMP NOT NULL, "accuseLe" TIMESTAMP, "transmisLe" TIMESTAMP, "transmisA" character varying(200), "resoluLe" TIMESTAMP, "resolution" text, "examineLe" date, "enregistreParId" uuid NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_351bf11cbd1cbfb98fda33b4f38" UNIQUE ("numero"), CONSTRAINT "PK_ccb34c01719889017e2246469f9" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "formations_utilisateurs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "email" character varying(255) NOT NULL, "nomComplet" character varying(200) NOT NULL, "profil" character varying(60), "structure" character varying(200), "organisateur" character varying(30) NOT NULL, "dateSession" date NOT NULL, "modules" text, "resultat" character varying(20) NOT NULL, "commentaire" text, "enregistreParId" uuid NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_13cb2a393bc93c5a9747c2e4bb6" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_34331657e6802d1a5aa3d7c31d" ON "formations_utilisateurs" ("email") `,
    );
    await queryRunner.query(
      `ALTER TABLE "incidents" ADD CONSTRAINT "FK_ea0e8ff2eb2fd498a1a53f33cc8" FOREIGN KEY ("enregistreParId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "formations_utilisateurs" ADD CONSTRAINT "FK_ef5b5b3281d4b7cdd3ab95ca286" FOREIGN KEY ("enregistreParId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "formations_utilisateurs" DROP CONSTRAINT "FK_ef5b5b3281d4b7cdd3ab95ca286"`,
    );
    await queryRunner.query(
      `ALTER TABLE "incidents" DROP CONSTRAINT "FK_ea0e8ff2eb2fd498a1a53f33cc8"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_34331657e6802d1a5aa3d7c31d"`,
    );
    await queryRunner.query(`DROP TABLE "formations_utilisateurs"`);
    await queryRunner.query(`DROP TABLE "incidents"`);
  }
}
