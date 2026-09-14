import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Contrainte d'unicité sur `localites.codeSource` — clé de rapprochement de
 * l'import CSV idempotent (voir LocalitesService#importerCsv et csv.util.ts).
 * Sans elle, rien n'empêche en base deux lignes avec le même codeSource, ce
 * qui casse silencieusement l'idempotence de l'import (deux lignes créées à
 * chaque rejeu au lieu d'une mise à jour).
 *
 * Un index unique PostgreSQL classique convient tel quel : NULL n'est jamais
 * égal à NULL, donc les localités sans codeSource (saisie manuelle, pas
 * issues d'un import) ne sont jamais en conflit entre elles — pas besoin d'un
 * index partiel explicite (`WHERE "codeSource" IS NOT NULL`), le comportement
 * natif de l'index unique suffit à obtenir l'unicité « partielle » recherchée.
 *
 * ATTENTION avant exécution en production : si des doublons de codeSource
 * existent déjà en base (saisie manuelle concurrente, import antérieur bogué,
 * reprise de données…), la création de l'index échoue. Le bloc PL/pgSQL
 * ci-dessous détecte ce cas et lève une erreur explicite listant les codes en
 * conflit *avant* de tenter la création de l'index, plutôt que de laisser
 * échouer l'index avec un message générique difficile à exploiter. Si cette
 * migration échoue à cause de ce bloc, dédoublonner manuellement les
 * `codeSource` listés (fusion ou vidage du codeSource des lignes en trop) puis
 * la relancer.
 *
 * Comme les autres migrations manuelles de ce module (voir
 * WorkflowDemandesEtAuditEtendu), elle n'a pas pu être exécutée dans cet
 * environnement : pas d'accès à une base PostgreSQL au moment de l'écrire.
 * Le schéma de `localites` est par ailleurs encore produit par `synchronize`
 * hors production ; cette migration suppose donc l'existence de la table.
 */
export class UniciteCodeSourceLocalites1788000000000
  implements MigrationInterface
{
  name = 'UniciteCodeSourceLocalites1788000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      DECLARE
        doublons text;
      BEGIN
        SELECT string_agg(sub."codeSource", ', ')
          INTO doublons
          FROM (
            SELECT "codeSource"
            FROM "localites"
            WHERE "codeSource" IS NOT NULL
            GROUP BY "codeSource"
            HAVING count(*) > 1
          ) sub;

        IF doublons IS NOT NULL THEN
          RAISE EXCEPTION
            'Doublons de codeSource dans "localites" : %. Dedoublonner avant d''ajouter la contrainte d''unicite.',
            doublons;
        END IF;
      END $$;
    `);

    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_localites_codeSource" ON "localites" ("codeSource");`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_localites_codeSource";`,
    );
  }
}
