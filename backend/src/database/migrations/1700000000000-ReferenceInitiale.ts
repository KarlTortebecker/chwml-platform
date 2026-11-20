import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migration de référence : le schéma complet de la plateforme, tel que le décrivent les entités, plus les objets que
 * les entités ne portent pas (extensions PostgreSQL, séquence du code ASC, index de recherche floue et de reprise).
 *
 * Générée le 20/11/2026 contre une base vide (`typeorm migration:generate`), en remplacement des 17 anciennes migrations,
 * qui complétaient un schéma toujours créé par `synchronize` et ne se rejouaient pas sur une base vierge (point T5).
 *
 * Idempotente à l'égard d'une base existante : si la table `users` existe déjà (base créée en mode développement par
 * `synchronize`), la migration ne fait rien et est simplement enregistrée comme appliquée.
 * À partir d'ici, tout changement de schéma passe par une nouvelle migration (`npm run migration:generate`).
 */
export class ReferenceInitiale1700000000000 implements MigrationInterface {
  name = 'ReferenceInitiale1700000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasTable('users')) {
      console.log(
        '[migration] schéma déjà présent : référence initiale non rejouée.',
      );
      return;
    }
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS postgis`);
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pg_trgm`);
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto`);
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
    await queryRunner.query(
      `CREATE SEQUENCE IF NOT EXISTS ascp_code_seq START WITH 1 INCREMENT BY 1`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."permissions_action_enum" AS ENUM('CREATE', 'READ', 'UPDATE', 'DELETE', 'EXPORT', 'VALIDATE', 'ADMINISTER')`,
    );
    await queryRunner.query(
      `CREATE TABLE "permissions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "code" character varying NOT NULL, "ressource" character varying NOT NULL, "action" "public"."permissions_action_enum" NOT NULL, "description" text, CONSTRAINT "UQ_8dad765629e83229da6feda1c1d" UNIQUE ("code"), CONSTRAINT "PK_920331560282b8bd21bb02290df" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "role_permissions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "roleId" uuid NOT NULL, "permissionId" uuid NOT NULL, CONSTRAINT "PK_84059017c90bfcb701b8fa42297" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_d430a02aad006d8a70f3acd7d0" ON "role_permissions" ("roleId", "permissionId") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."roles_typeperimetre_enum" AS ENUM('NATIONAL', 'REGION', 'DISTRICT', 'AIRE_SANTE', 'FOSA', 'CONFIGURABLE')`,
    );
    await queryRunner.query(
      `CREATE TABLE "roles" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "code" character varying(100) NOT NULL, "libelle" character varying NOT NULL, "typePerimetre" "public"."roles_typeperimetre_enum" NOT NULL, "masquageChampsSensibles" boolean NOT NULL DEFAULT false, "description" text, CONSTRAINT "UQ_f6d54f95c31b73fb1bdd8e91d0c" UNIQUE ("code"), CONSTRAINT "PK_c1433d71a4838793a49dcad46ab" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."localites_type_enum" AS ENUM('REGION', 'DEPARTEMENT', 'DISTRICT', 'ARRONDISSEMENT', 'COMMUNE', 'AIRE_DE_SANTE', 'QUARTIER')`,
    );
    await queryRunner.query(
      `CREATE TABLE "localites" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "nom" character varying NOT NULL, "type" "public"."localites_type_enum" NOT NULL, "codeSource" character varying, "parentId" uuid, "cheminHierarchique" character varying, "geometrie" geometry(Point,4326), "commune" character varying, "classification" character varying, "validiteDebut" date, "validiteFin" date, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_6b7b143bb55cecad789fd94b67f" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_localites_codeSource" ON "localites" ("codeSource") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_730d6e2deb2ae0c759bf9c667e" ON "localites" ("type", "parentId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "accords_partage" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "partenaire" character varying NOT NULL, "perimetreAcces" text NOT NULL, "dateSignature" date NOT NULL, "champsExclus" text, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_71fc3fe8072094cd175a0fa8361" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "user_role_assignments" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "roleId" uuid NOT NULL, "perimetreLocaliteId" uuid, "accordPartageId" uuid, "dateFin" date, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_ac634a3aa59d70bf0fb7b423b47" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_207bd1768c9fa4f9e9132e60a8" ON "user_role_assignments" ("userId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "email" character varying NOT NULL, "passwordHash" character varying NOT NULL, "nom" character varying NOT NULL, "prenom" character varying NOT NULL, "actif" boolean NOT NULL DEFAULT true, "mustChangePassword" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."ressources_categorie_enum" AS ENUM('EQUIPEMENT', 'INTRANT')`,
    );
    await queryRunner.query(
      `CREATE TABLE "ressources" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "nom" character varying NOT NULL, "categorie" "public"."ressources_categorie_enum" NOT NULL, CONSTRAINT "UQ_0969b5487cd41a179bc140bbfb8" UNIQUE ("nom"), CONSTRAINT "PK_12d064e9f5a70573c0e074c1e46" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "modules_formation" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "libelle" character varying NOT NULL, "categorie" character varying, CONSTRAINT "UQ_fb29a7bac0a7eb0283e5bf99775" UNIQUE ("libelle"), CONSTRAINT "PK_8a311ac1113904f300e8deae324" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."synchros_mfl_mode_enum" AS ENUM('COMPLET', 'INCREMENTAL')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."synchros_mfl_statut_enum" AS ENUM('EN_COURS', 'REUSSIE', 'SIMULEE', 'ECHEC')`,
    );
    await queryRunner.query(
      `CREATE TABLE "synchros_mfl" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "mode" "public"."synchros_mfl_mode_enum" NOT NULL, "statut" "public"."synchros_mfl_statut_enum" NOT NULL, "depuis" TIMESTAMP WITH TIME ZONE, "debutLe" TIMESTAMP WITH TIME ZONE NOT NULL, "finLe" TIMESTAMP WITH TIME ZONE, "declencheePar" uuid, "rapport" jsonb, "erreur" text, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_f6183415a1ba237a921d0556a61" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."demandes_modification_entitetype_enum" AS ENUM('ASCP', 'LOCALITE', 'STRUCTURE_SANITAIRE')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."demandes_modification_statut_enum" AS ENUM('SOUMISE', 'EN_REVUE', 'ACCEPTEE', 'REFUSEE')`,
    );
    await queryRunner.query(
      `CREATE TABLE "demandes_modification" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "entiteType" "public"."demandes_modification_entitetype_enum" NOT NULL, "entiteId" uuid NOT NULL, "attribut" character varying NOT NULL, "ancienneValeur" text, "nouvelleValeur" text NOT NULL, "motif" text, "statut" "public"."demandes_modification_statut_enum" NOT NULL DEFAULT 'SOUMISE', "dateValiditeTemporelle" date, "soumisParId" uuid NOT NULL, "commentaireExamen" text, "examineParId" uuid, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_74e54e709be1513a50933f0665c" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."parametres_gouvernance_entitetype_enum" AS ENUM('ASCP', 'LOCALITE', 'STRUCTURE_SANITAIRE')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."parametres_gouvernance_mode_enum" AS ENUM('DIRECT', 'APPROBATION', 'INTERDIT')`,
    );
    await queryRunner.query(
      `CREATE TABLE "parametres_gouvernance" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "entiteType" "public"."parametres_gouvernance_entitetype_enum" NOT NULL, "attribut" character varying NOT NULL, "mode" "public"."parametres_gouvernance_mode_enum" NOT NULL, "justification" text, "modifieParId" uuid, "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_866fca914a62f103cddc0ec242a" UNIQUE ("entiteType", "attribut"), CONSTRAINT "PK_fbbf9b045c13be58e78a425f734" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "formulaire_versions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "numero" integer NOT NULL, "changement" character varying(300) NOT NULL, "motif" text, "definition" jsonb NOT NULL, "base" jsonb NOT NULL DEFAULT '[]', "auteurId" uuid NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_6740886fd9752b732f803da9aea" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_1ceb7f2f045c6ee36c6d409614" ON "formulaire_versions" ("numero") `,
    );
    await queryRunner.query(
      `CREATE TABLE "champs_base_config" ("cle" character varying(60) NOT NULL, "libelle" character varying(150), "libelleEn" character varying(150), "aide" character varying(300), "obligatoire" boolean, "masque" boolean NOT NULL DEFAULT false, "options" jsonb, "modifieParId" uuid, "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_e76bc6cb092b227bda31f94233f" PRIMARY KEY ("cle"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."structures_sanitaires_categorie_enum" AS ENUM('PUBLIC', 'PRIVEE')`,
    );
    await queryRunner.query(
      `CREATE TABLE "structures_sanitaires" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "codeMfl" character varying, "mflId" character varying, "mflGuid" character varying, "attributsMfl" jsonb, "derniereSynchroMfl" TIMESTAMP WITH TIME ZONE, "nom" character varying NOT NULL, "niveau" character varying, "categorie" "public"."structures_sanitaires_categorie_enum", "statut" character varying, "localiteId" uuid, "geolocalisation" geometry(Point,4326), "validiteFin" date, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_716adbd53ad11ec4896133f160c" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_structures_mflId" ON "structures_sanitaires" ("mflId") WHERE "mflId" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE TABLE "champs_formulaire" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "cle" character varying(40) NOT NULL, "libelle" character varying(150) NOT NULL, "libelleEn" character varying(150), "aide" character varying(300), "section" character varying(20) NOT NULL, "type" character varying(20) NOT NULL, "obligatoire" boolean NOT NULL DEFAULT false, "valeurUnique" boolean NOT NULL DEFAULT false, "reporting" boolean NOT NULL DEFAULT false, "options" jsonb NOT NULL DEFAULT '[]', "condition" jsonb, "ordre" integer NOT NULL DEFAULT '0', "actif" boolean NOT NULL DEFAULT true, "creeParId" uuid, "modifieParId" uuid, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_ba09ff8ca80d3dea9463363140c" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_086ef6004791a95d4228552540" ON "champs_formulaire" ("cle") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_f72fd69790df2d175530566e54" ON "champs_formulaire" ("actif") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."ascp_categories_type_enum" AS ENUM('ASCP', 'ACCRA', 'APS', 'PERE_EDUCATEUR', 'MERE_NAVIGATEUR', 'RELAIS_COMMUNAUTAIRE', 'DISTRIBUTEUR_COMMUNAUTAIRE', 'MENTOR_COMMUNAUTAIRE_TB', 'PAPA_CHAMPION', 'AUTRE')`,
    );
    await queryRunner.query(
      `CREATE TABLE "ascp_categories" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ascpId" uuid NOT NULL, "type" "public"."ascp_categories_type_enum" NOT NULL, "anneeDebut" date, "anneeFin" date, "precisionAutre" character varying(200), CONSTRAINT "PK_d9aa3ea8fa6c555289640185cc6" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_a810854ee013536272d472125d" ON "ascp_categories" ("ascpId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "ascp_affectations" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ascpId" uuid NOT NULL, "structureSanitaireId" uuid NOT NULL, "dateDebut" date NOT NULL, "dateFin" date, CONSTRAINT "PK_9dba6b1ca41a82229b0a4d9e918" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_4551d2c92212cd8bb15aeaaa81" ON "ascp_affectations" ("ascpId") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."ascp_sexe_enum" AS ENUM('MASCULIN', 'FEMININ')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."ascp_statutmatrimonial_enum" AS ENUM('CELIBATAIRE', 'MARIE', 'MARIAGE_COUTUMIER', 'UNION_LIBRE', 'DIVORCE', 'SEPARE', 'VEUF')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."ascp_conditionphysique_enum" AS ENUM('NORMAL', 'HANDICAPE')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."ascp_statutfonctionnel_enum" AS ENUM('ACTIF', 'INACTIF', 'DECEDE')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."ascp_bgpro_niveau_scolaire_enum" AS ENUM('NON_SCOLARISE', 'CEPE', 'BEPC', 'PROBATOIRE', 'BACCALAUREAT', 'BTS', 'LICENCE', 'MAITRISE', 'DOCTORAT')`,
    );
    await queryRunner.query(
      `CREATE TABLE "ascp" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "codeAscp" character varying, "numeroMinfi" character varying, "referenceExterne" character varying(100), "empreinteImport" character varying(64), "numeroCNI" character varying, "dateDelivranceCNI" date, "nomComplet" character varying NOT NULL, "prenom" character varying, "petitNomLocal" character varying, "dateNaissance" date, "sexe" "public"."ascp_sexe_enum", "telephone" character varying, "telephoneSecondaire" character varying, "email" character varying, "villeNaissance" character varying, "regionNaissance" character varying, "nomMere" character varying, "regionOrigineDuPere" character varying, "statutMatrimonial" "public"."ascp_statutmatrimonial_enum", "nombreEnfants" integer, "conditionPhysique" "public"."ascp_conditionphysique_enum", "photoUrl" character varying, "statutFonctionnel" "public"."ascp_statutfonctionnel_enum" NOT NULL DEFAULT 'ACTIF', "dateEffetStatut" date, "besoinRenforcement" boolean, "structureRattachementActuelleId" uuid, "clientRef" uuid, "creeParId" uuid, "fusionneVersId" uuid, "champsPersonnalises" jsonb NOT NULL DEFAULT '{}', "versionFormulaire" integer, "valide" boolean NOT NULL DEFAULT false, "statutValidation" character varying(20) NOT NULL DEFAULT 'BROUILLON', "motifRejet" text, "valideParId" uuid, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "adresse_quartier_id" uuid, "adresse_region" character varying, "adresse_departement" character varying, "adresse_district" character varying, "adresse_arrondissement" character varying, "adresse_commune" character varying, "adresse_aire_sante" character varying, "adresse_quartier_domicile" character varying, "adresse_geolocalisation" geometry(Point,4326), "bgpro_niveau_scolaire" "public"."ascp_bgpro_niveau_scolaire_enum", "bgpro_profession_principale" character varying, "bgpro_lieu_travail_principal" character varying, "bgpro_geolocalisation_travail" geometry(Point,4326), "bgpro_competences_informatiques" text array NOT NULL DEFAULT '{}', "bgpro_competences_linguistiques" text array NOT NULL DEFAULT '{}', "bgpro_langue_locale_principale" character varying, "bgpro_autres_langues_locales" character varying, CONSTRAINT "PK_1a459f96ea50f4986d675efa3f2" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_eb30ff62adfb07071ec973adb8" ON "ascp" ("codeAscp") WHERE "codeAscp" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_a83fe6cdfb48de008080a9ed6f" ON "ascp" ("referenceExterne") WHERE "referenceExterne" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_20b676d522a671900773828bd8" ON "ascp" ("numeroCNI") WHERE "numeroCNI" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_adfa1e58f7263f8e11c273ebc1" ON "ascp" ("clientRef") WHERE "clientRef" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE TABLE "ascp_zones_intervention" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ascpId" uuid NOT NULL, "localiteId" uuid NOT NULL, "dateDebut" date NOT NULL, "dateFin" date, CONSTRAINT "PK_db871e944fc9a0183868d542dcf" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_6856ff2b0432f2d6c2861ae3dc" ON "ascp_zones_intervention" ("ascpId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "ascp_parcours_formation" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ascpId" uuid NOT NULL, "anneeEnrolement" integer, CONSTRAINT "UQ_ee7558bb25840f6e946ee58f703" UNIQUE ("ascpId"), CONSTRAINT "REL_ee7558bb25840f6e946ee58f70" UNIQUE ("ascpId"), CONSTRAINT "PK_58a007ac591337e9aaf04241d7d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "ascp_validations_module" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "parcoursFormationId" uuid NOT NULL, "moduleFormationId" uuid NOT NULL, "anneeValidation" integer, "statutCompletion" character varying, CONSTRAINT "PK_9bfb744b5b8cf7bd504b80678cd" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_4142dc14dbb9869dc2da324c1d" ON "ascp_validations_module" ("parcoursFormationId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "imports_ascp" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "nomFichier" character varying(255) NOT NULL, "mode" character varying(20) NOT NULL, "simulation" boolean NOT NULL DEFAULT false, "valider" boolean NOT NULL DEFAULT false, "statut" character varying(20) NOT NULL DEFAULT 'EN_COURS', "total" integer NOT NULL DEFAULT '0', "traitees" integer NOT NULL DEFAULT '0', "creees" integer NOT NULL DEFAULT '0', "misesAJour" integer NOT NULL DEFAULT '0', "inchangees" integer NOT NULL DEFAULT '0', "ignorees" integer NOT NULL DEFAULT '0', "rejetees" integer NOT NULL DEFAULT '0', "avertissements" integer NOT NULL DEFAULT '0', "rapport" jsonb NOT NULL DEFAULT '[]', "rapportTronque" boolean NOT NULL DEFAULT false, "colonnesReconnues" jsonb NOT NULL DEFAULT '[]', "colonnesIgnorees" jsonb NOT NULL DEFAULT '[]', "erreur" text, "creeParId" uuid NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "termineLe" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_1c5f22f07083d8c71d1aff3be54" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_0789cf295a9724c780753ff085" ON "imports_ascp" ("statut") `,
    );
    await queryRunner.query(
      `CREATE TABLE "ascp_difficultes_rencontrees" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ascpId" uuid NOT NULL, "type" character varying NOT NULL, "descriptif" text, CONSTRAINT "PK_ec24e0cadf7528314340b71be58" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_d2d0862fdebb52f0ecfb28fb06" ON "ascp_difficultes_rencontrees" ("ascpId") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."ascp_contrats_typecontrat_enum" AS ENUM('PERMANENT', 'TEMPORAIRE')`,
    );
    await queryRunner.query(
      `CREATE TABLE "ascp_contrats" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ascpId" uuid NOT NULL, "motivationFinanciere" boolean NOT NULL DEFAULT false, "montantMensuel" numeric(12,2), "contractualise" boolean NOT NULL DEFAULT false, "organisationContractuelle" character varying, "organisationAutrePrecision" character varying(200), "debutPriseEnCharge" date, "finContrat" date, "typeContrat" "public"."ascp_contrats_typecontrat_enum", CONSTRAINT "PK_9011d251ddb8d8078bff7351642" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_fe0854e98ff6950d8a818a8fcd" ON "ascp_contrats" ("ascpId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "ascp_besoins_renforcement" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ascpId" uuid NOT NULL, "moduleFormationId" uuid NOT NULL, CONSTRAINT "UQ_a4e39c212a2d97ee44e6a590af0" UNIQUE ("ascpId", "moduleFormationId"), CONSTRAINT "PK_c67d477799cad7dc6a3c3ae59c8" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_dc0a70a690b31fa11134a20cc6" ON "ascp_besoins_renforcement" ("ascpId") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."ascp_audit_log_action_enum" AS ENUM('CREATION', 'MODIFICATION', 'SUPPRESSION_LOGIQUE', 'VALIDATION', 'REJET', 'SOUMISSION', 'ENREGISTREMENT', 'CONFIRMATION', 'CHANGEMENT_STATUT')`,
    );
    await queryRunner.query(
      `CREATE TABLE "ascp_audit_log" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ascpId" uuid NOT NULL, "action" "public"."ascp_audit_log_action_enum" NOT NULL, "entiteSource" character varying(100) NOT NULL DEFAULT 'Ascp', "utilisateurId" uuid, "horodatage" TIMESTAMP NOT NULL DEFAULT now(), "anciennesValeurs" jsonb, "nouvellesValeurs" jsonb, CONSTRAINT "PK_fadb5e03ecec8fd8a8649101f0c" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_94b1528b316ff7d603400f8274" ON "ascp_audit_log" ("ascpId", "horodatage") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."ascp_activites_type_enum" AS ENUM('CURATIVE', 'PREVENTIVE', 'PROMOTIONNELLE', 'REHABILITATION', 'RAPPORTAGE', 'REFERENCE')`,
    );
    await queryRunner.query(
      `CREATE TABLE "ascp_activites" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ascpId" uuid NOT NULL, "type" "public"."ascp_activites_type_enum" NOT NULL, "libelle" character varying NOT NULL, "periode" date, CONSTRAINT "PK_5d7f161527103f5820141ba57f5" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_a5e2e06e723bbad4898c41240b" ON "ascp_activites" ("ascpId", "type") `,
    );
    await queryRunner.query(
      `CREATE TABLE "ascp_dotations_ressource" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ascpId" uuid NOT NULL, "ressourceId" uuid NOT NULL, "dateAttribution" date, "quantite" integer, CONSTRAINT "PK_5141d65588662d9f7700cf834d5" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_75439313228b1bef590d31b8d1" ON "ascp_dotations_ressource" ("ascpId") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."ascp_doublons_candidats_statut_enum" AS ENUM('DETECTE', 'CONFIRME', 'REJETE', 'FUSIONNE')`,
    );
    await queryRunner.query(
      `CREATE TABLE "ascp_doublons_candidats" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ascpAId" uuid NOT NULL, "ascpBId" uuid NOT NULL, "scoreSimilarite" double precision, "criteresCompares" text, "statut" "public"."ascp_doublons_candidats_statut_enum" NOT NULL DEFAULT 'DETECTE', "conserveId" uuid, "traiteParId" uuid, "dateTraitement" TIMESTAMP, "commentaire" text, "dateDetection" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_512b04eeca474defc0533f4c2f1" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_8258814361ed62a4d9188e90c6" ON "ascp_doublons_candidats" ("ascpAId", "ascpBId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "ascp_supervisions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ascpId" uuid NOT NULL, "frequence" character varying, "dateDerniereSupervision" date, "entiteSuperviseuse" character varying, "profilSuperviseur" character varying, CONSTRAINT "PK_ae1f63873701e645477b01cedaa" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_6d030728659fac0837ce0d8a69" ON "ascp_supervisions" ("ascpId") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."audit_log_operation_enum" AS ENUM('INSERT', 'UPDATE', 'REMOVE')`,
    );
    await queryRunner.query(
      `CREATE TABLE "audit_log" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "entite" character varying(100) NOT NULL, "entiteId" character varying NOT NULL, "operation" "public"."audit_log_operation_enum" NOT NULL, "utilisateurId" uuid, "horodatage" TIMESTAMP NOT NULL DEFAULT now(), "avant" jsonb, "apres" jsonb, CONSTRAINT "PK_07fefa57f7f5ab8fc3f52b3ed0b" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_d201c2efe56a6e73e2c241d023" ON "audit_log" ("utilisateurId", "horodatage") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_1195a284e2e34b30199865f133" ON "audit_log" ("entite", "entiteId", "horodatage") `,
    );
    await queryRunner.query(
      `CREATE TABLE "menus" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "code" character varying NOT NULL, "libelle" character varying NOT NULL, "icone" character varying, "route" character varying, "ordre" integer NOT NULL DEFAULT '0', "parentId" uuid, "permissionRequiseId" uuid, CONSTRAINT "UQ_9b9626d392ff967d6715178a3ee" UNIQUE ("code"), CONSTRAINT "PK_3fec3d93327f4538e0cbd4349c4" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_c8cd292b94660d6fdce3960a5c" ON "menus" ("parentId", "ordre") `,
    );
    await queryRunner.query(
      `ALTER TABLE "role_permissions" ADD CONSTRAINT "FK_b4599f8b8f548d35850afa2d12c" FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "role_permissions" ADD CONSTRAINT "FK_06792d0c62ce6b0203c03643cdd" FOREIGN KEY ("permissionId") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "localites" ADD CONSTRAINT "FK_0b1fd55d1df21f924133fb51add" FOREIGN KEY ("parentId") REFERENCES "localites"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_role_assignments" ADD CONSTRAINT "FK_207bd1768c9fa4f9e9132e60a84" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_role_assignments" ADD CONSTRAINT "FK_78d72d76584e98654584fbb33c0" FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_role_assignments" ADD CONSTRAINT "FK_d70870d61e819dc1ea3bf7aad45" FOREIGN KEY ("perimetreLocaliteId") REFERENCES "localites"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_role_assignments" ADD CONSTRAINT "FK_c361e0340d84e9788a11a676ed2" FOREIGN KEY ("accordPartageId") REFERENCES "accords_partage"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "demandes_modification" ADD CONSTRAINT "FK_cb60861e822bca49c131d7cb62d" FOREIGN KEY ("soumisParId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "demandes_modification" ADD CONSTRAINT "FK_ad532cbe0e955ff474597e1e1d9" FOREIGN KEY ("examineParId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "structures_sanitaires" ADD CONSTRAINT "FK_5f94a0496d098bcd10e50a7db2e" FOREIGN KEY ("localiteId") REFERENCES "localites"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp_categories" ADD CONSTRAINT "FK_a810854ee013536272d472125d5" FOREIGN KEY ("ascpId") REFERENCES "ascp"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp_affectations" ADD CONSTRAINT "FK_4551d2c92212cd8bb15aeaaa81e" FOREIGN KEY ("ascpId") REFERENCES "ascp"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp_affectations" ADD CONSTRAINT "FK_a1a918715cb4549c8e7f365a4cf" FOREIGN KEY ("structureSanitaireId") REFERENCES "structures_sanitaires"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp" ADD CONSTRAINT "FK_5ad83349f7932fe7e3a2353992a" FOREIGN KEY ("structureRattachementActuelleId") REFERENCES "structures_sanitaires"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp" ADD CONSTRAINT "FK_cac893960b574135734cef45afd" FOREIGN KEY ("creeParId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp" ADD CONSTRAINT "FK_b61132ab888196b5b38f9c87888" FOREIGN KEY ("valideParId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp_zones_intervention" ADD CONSTRAINT "FK_6856ff2b0432f2d6c2861ae3dc3" FOREIGN KEY ("ascpId") REFERENCES "ascp"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp_zones_intervention" ADD CONSTRAINT "FK_582e0c20a32819bec02a0bbeaa2" FOREIGN KEY ("localiteId") REFERENCES "localites"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp_parcours_formation" ADD CONSTRAINT "FK_ee7558bb25840f6e946ee58f703" FOREIGN KEY ("ascpId") REFERENCES "ascp"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp_validations_module" ADD CONSTRAINT "FK_4142dc14dbb9869dc2da324c1d9" FOREIGN KEY ("parcoursFormationId") REFERENCES "ascp_parcours_formation"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp_validations_module" ADD CONSTRAINT "FK_99ddb8fbd88ec62293a16650e7a" FOREIGN KEY ("moduleFormationId") REFERENCES "modules_formation"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp_difficultes_rencontrees" ADD CONSTRAINT "FK_d2d0862fdebb52f0ecfb28fb068" FOREIGN KEY ("ascpId") REFERENCES "ascp"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp_contrats" ADD CONSTRAINT "FK_fe0854e98ff6950d8a818a8fcd9" FOREIGN KEY ("ascpId") REFERENCES "ascp"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp_besoins_renforcement" ADD CONSTRAINT "FK_dc0a70a690b31fa11134a20cc60" FOREIGN KEY ("ascpId") REFERENCES "ascp"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp_besoins_renforcement" ADD CONSTRAINT "FK_64154c1906f6698fa45fabd1fc8" FOREIGN KEY ("moduleFormationId") REFERENCES "modules_formation"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp_audit_log" ADD CONSTRAINT "FK_42319a711c5eb8eee679ae901ba" FOREIGN KEY ("ascpId") REFERENCES "ascp"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp_audit_log" ADD CONSTRAINT "FK_50ab180626a07a608a8abfd8647" FOREIGN KEY ("utilisateurId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp_activites" ADD CONSTRAINT "FK_e7f70d14970cea1593969fb5687" FOREIGN KEY ("ascpId") REFERENCES "ascp"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp_dotations_ressource" ADD CONSTRAINT "FK_75439313228b1bef590d31b8d1a" FOREIGN KEY ("ascpId") REFERENCES "ascp"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp_dotations_ressource" ADD CONSTRAINT "FK_3c9b072cae0f41cddd04e23a167" FOREIGN KEY ("ressourceId") REFERENCES "ressources"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp_doublons_candidats" ADD CONSTRAINT "FK_d3c5902320aaa4a37840304aad3" FOREIGN KEY ("ascpAId") REFERENCES "ascp"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp_doublons_candidats" ADD CONSTRAINT "FK_64dfe2210a8947e3690d34ec5d6" FOREIGN KEY ("ascpBId") REFERENCES "ascp"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp_doublons_candidats" ADD CONSTRAINT "FK_b994b072d5da57595c3c918ab40" FOREIGN KEY ("traiteParId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ascp_supervisions" ADD CONSTRAINT "FK_6d030728659fac0837ce0d8a693" FOREIGN KEY ("ascpId") REFERENCES "ascp"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "audit_log" ADD CONSTRAINT "FK_ce997d53fe27e2a5ae4fa51f85d" FOREIGN KEY ("utilisateurId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "menus" ADD CONSTRAINT "FK_8523e13f1ba719e16eb474657ec" FOREIGN KEY ("parentId") REFERENCES "menus"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "menus" ADD CONSTRAINT "FK_bbb223651f1cce1ad163a44fee2" FOREIGN KEY ("permissionRequiseId") REFERENCES "permissions"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    // Objets hors entités : recherche floue (détection des doublons), reprise des fiches, filtres.
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_ascp_nomComplet_trgm" ON "ascp" USING GIN ("nomComplet" gin_trgm_ops)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_ascp_prenom_trgm" ON "ascp" USING GIN ("prenom" gin_trgm_ops)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_ascp_telephone" ON "ascp" ("telephone")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_ascp_fusionneVersId" ON "ascp" ("fusionneVersId")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_ascp_updatedAt_id" ON "ascp" ("updatedAt", "id")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_ascp_statutValidation" ON "ascp" ("statutValidation")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_ascp_champsPersonnalises" ON "ascp" USING gin ("champsPersonnalises")`,
    );
  }

  public down(): Promise<void> {
    return Promise.reject(
      new Error(
        "La référence initiale n'est pas réversible : restaurer une sauvegarde.",
      ),
    );
  }
}
