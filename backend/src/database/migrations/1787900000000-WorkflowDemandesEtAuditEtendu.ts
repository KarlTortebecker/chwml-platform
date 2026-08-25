import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Schéma du lot S10 : workflow de demande de modification (§10 — Workflow),
 * audit étendu à l'agrégat ASCp (§10 — « conserver l'historique complet des
 * modifications d'un profil ASC ») et champs §9 manquants (56-57).
 *
 * 1. `ascp_audit_log_action_enum` : ajout de VALIDATION, REJET et
 *    CHANGEMENT_STATUT — sans elles, ces trois actions étaient journalisées
 *    en MODIFICATION et devenaient indiscernables.
 * 2. `ascp_audit_log.entiteSource` : les collections de la fiche (catégories,
 *    contrat, activités, modules validés…) écrivent désormais dans cette
 *    table ; il faut savoir de quelle entité vient la ligne. DEFAULT 'Ascp'
 *    car toutes les lignes existantes viennent de la table racine.
 * 3. `demandes_modification.commentaireExamen` : retour de l'examinateur au
 *    demandeur (§10 — suivi auprès de l'utilisateur qui a soumis).
 * 4. `ascp.besoinRenforcement` + table `ascp_besoins_renforcement` :
 *    §9 champs 56 et 57.
 *
 * Rappel du contexte (déjà signalé dans CreateAuditTables) : le schéma de
 * base est encore produit par `synchronize` hors production ; les tables
 * `ascp` et `demandes_modification` n'ont jamais eu de migration de création.
 * Cette migration suppose donc leur existence — une migration de référence
 * (baseline) complète reste à produire avant le premier déploiement en
 * production, où `synchronize` est désactivé.
 *
 * Écrite à la main plutôt que par `migration:generate` : aucune base
 * PostgreSQL n'était joignable au moment du développement (voir SUIVI-DEV).
 */
export class WorkflowDemandesEtAuditEtendu1787900000000 implements MigrationInterface {
  name = 'WorkflowDemandesEtAuditEtendu1787900000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ALTER TYPE ... ADD VALUE est autorisé dans une transaction depuis
    // PostgreSQL 12 tant que la nouvelle valeur n'y est pas utilisée — ce qui
    // est le cas ici (aucune écriture de données dans cette migration).
    for (const valeur of ['VALIDATION', 'REJET', 'CHANGEMENT_STATUT']) {
      await queryRunner.query(
        `ALTER TYPE "ascp_audit_log_action_enum" ADD VALUE IF NOT EXISTS '${valeur}';`,
      );
    }

    await queryRunner.query(
      `ALTER TABLE "ascp_audit_log" ADD COLUMN IF NOT EXISTS "entiteSource" character varying(100) NOT NULL DEFAULT 'Ascp';`,
    );

    await queryRunner.query(
      `ALTER TABLE "demandes_modification" ADD COLUMN IF NOT EXISTS "commentaireExamen" text NULL;`,
    );

    await queryRunner.query(
      `ALTER TABLE "ascp" ADD COLUMN IF NOT EXISTS "besoinRenforcement" boolean NULL;`,
    );

    // Désactivation d'une FOSA sans suppression physique (§10 « ajouter,
    // modifier, désactiver »). Lue par StructuresService.findAll : sans cette
    // colonne, toute recherche de FOSA échoue une fois `synchronize` désactivé.
    await queryRunner.query(
      `ALTER TABLE "structures_sanitaires" ADD COLUMN IF NOT EXISTS "validiteFin" date NULL;`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "ascp_besoins_renforcement" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "ascpId" uuid NOT NULL,
        "moduleFormationId" uuid NOT NULL,
        CONSTRAINT "UQ_ascp_besoins_renforcement_ascp_module"
          UNIQUE ("ascpId", "moduleFormationId"),
        CONSTRAINT "FK_ascp_besoins_renforcement_ascp" FOREIGN KEY ("ascpId")
          REFERENCES "ascp"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_ascp_besoins_renforcement_module" FOREIGN KEY ("moduleFormationId")
          REFERENCES "modules_formation"("id") ON DELETE RESTRICT
      );
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_ascp_besoins_renforcement_ascpId" ON "ascp_besoins_renforcement" ("ascpId");`,
    );

    // Régime de gouvernance par attribut (§10) : quels champs se modifient
    // directement, lesquels passent par approbation. Table d'exceptions — un
    // attribut absent suit le régime par défaut (APPROBATION).
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "parametres_gouvernance_mode_enum"
          AS ENUM ('DIRECT', 'APPROBATION', 'INTERDIT');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "parametres_gouvernance" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "entiteType" "demandes_modification_entitetype_enum" NOT NULL,
        "attribut" character varying NOT NULL,
        "mode" "parametres_gouvernance_mode_enum" NOT NULL,
        "justification" text NULL,
        "modifieParId" uuid NULL,
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_parametres_gouvernance_entite_attribut"
          UNIQUE ("entiteType", "attribut")
      );
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "parametres_gouvernance";`);
    await queryRunner.query(
      `DROP TYPE IF EXISTS "parametres_gouvernance_mode_enum";`,
    );
    await queryRunner.query(
      `DROP TABLE IF EXISTS "ascp_besoins_renforcement";`,
    );
    await queryRunner.query(
      `ALTER TABLE "structures_sanitaires" DROP COLUMN IF EXISTS "validiteFin";`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp" DROP COLUMN IF EXISTS "besoinRenforcement";`,
    );
    await queryRunner.query(
      `ALTER TABLE "demandes_modification" DROP COLUMN IF EXISTS "commentaireExamen";`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp_audit_log" DROP COLUMN IF EXISTS "entiteSource";`,
    );

    // PostgreSQL ne sait pas retirer une valeur d'un enum : il faut recréer le
    // type. Les lignes portant une des trois nouvelles actions sont ramenées à
    // MODIFICATION (leur ancienne représentation) plutôt que supprimées — un
    // journal d'audit ne se tronque pas sur un retour arrière de schéma.
    await queryRunner.query(`
      UPDATE "ascp_audit_log"
      SET "action" = 'MODIFICATION'
      WHERE "action" IN ('VALIDATION', 'REJET', 'CHANGEMENT_STATUT');
    `);
    await queryRunner.query(
      `ALTER TYPE "ascp_audit_log_action_enum" RENAME TO "ascp_audit_log_action_enum_old";`,
    );
    await queryRunner.query(
      `CREATE TYPE "ascp_audit_log_action_enum" AS ENUM ('CREATION', 'MODIFICATION', 'SUPPRESSION_LOGIQUE');`,
    );
    await queryRunner.query(`
      ALTER TABLE "ascp_audit_log"
        ALTER COLUMN "action" TYPE "ascp_audit_log_action_enum"
        USING "action"::text::"ascp_audit_log_action_enum";
    `);
    await queryRunner.query(`DROP TYPE "ascp_audit_log_action_enum_old";`);
  }
}
