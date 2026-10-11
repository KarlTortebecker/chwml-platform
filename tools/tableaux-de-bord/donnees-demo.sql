-- Données de démonstration pour les tableaux de bord analytiques (indicateurs 5 à 16).
--
-- Les fiches d'essai de la base de développement n'ont ni contrat, ni supervision, ni
-- formation, ni dotation, ni activité : sans ce jeu, la plupart des graphiques sont vides.
-- Ce script ajoute des lignes SYNTHÉTIQUES (aléatoires, reproductibles) aux fiches
-- existantes, uniquement quand elles n'en ont pas. Rien n'est supprimé ni remplacé.
-- Chaque ligne ajoutée est consignée dans `donnees_demo_tableaux_de_bord` ;
-- `retirer-donnees-demo.sql` les retire toutes. À ne JAMAIS lancer sur des données réelles.
--
--   wsl docker exec -i chwml_postgres psql -U chwml -d chwml_dev -v ON_ERROR_STOP=1 < donnees-demo.sql
\set ON_ERROR_STOP on
BEGIN;

CREATE TABLE IF NOT EXISTS donnees_demo_tableaux_de_bord (
  nom_table text NOT NULL,
  id uuid NOT NULL
);
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM donnees_demo_tableaux_de_bord) THEN
    RAISE EXCEPTION 'Des données de démonstration sont déjà en place : lancer d''abord retirer-donnees-demo.sql';
  END IF;
END $$;

SELECT setseed(0.42);

-- Pour que les cartes ne soient pas d'une seule teinte, chaque région reçoit un facteur
-- (de 0,55 à 1,45) tiré de son nom : les couvertures varient d'une région à l'autre.

-- Contrats : 45 % des fiches sans contrat
WITH cibles AS (
  SELECT a.id, random() < 0.55 AS motiv FROM ascp a
   WHERE a."fusionneVersId" IS NULL
     AND NOT EXISTS (SELECT 1 FROM ascp_contrats c WHERE c."ascpId" = a.id)
     AND random() < 0.45
), orgs AS (
  SELECT ARRAY['Plan International Cameroon','NAFI','KASAFRO','GTR / RTG SIDA','RISE (paludisme)','SHUDASER',
               'HEDECS','Jhpiego','Reach Out Cameroon','NOLFOWOP','Fonds mondial','UHC (Couverture santé universelle)',
               'Medicine for Humanity','EGPAF','SAMARIYA'] AS liste
), ins AS (
  INSERT INTO ascp_contrats ("ascpId", "motivationFinanciere", "montantMensuel", contractualise,
                             "organisationContractuelle", "debutPriseEnCharge", "finContrat", "typeContrat")
  SELECT c.id,
         c.motiv,
         CASE WHEN c.motiv THEN (20000 + floor(random() * 6) * 5000) END,
         true,
         o.liste[1 + floor(random() * array_length(o.liste, 1))::int],
         current_date - (200 + floor(random() * 900))::int,
         current_date + (floor(random() * 520) - 70)::int,
         (CASE WHEN random() < 0.4 THEN 'PERMANENT' ELSE 'TEMPORAIRE' END)::ascp_contrats_typecontrat_enum
    FROM cibles c CROSS JOIN orgs o
  RETURNING id
)
INSERT INTO donnees_demo_tableaux_de_bord SELECT 'ascp_contrats', id FROM ins;

-- Supervisions : 70 % des fiches
WITH cibles AS (
  SELECT a.id, (0.55 + (abs(hashtext(coalesce(a.adresse_region, ''))) % 100) / 100.0 * 0.9) AS rf FROM ascp a
   WHERE a."fusionneVersId" IS NULL
     AND NOT EXISTS (SELECT 1 FROM ascp_supervisions s WHERE s."ascpId" = a.id)
     AND random() < 0.70
), ins AS (
  INSERT INTO ascp_supervisions ("ascpId", frequence, "dateDerniereSupervision", "entiteSuperviseuse", "profilSuperviseur")
  SELECT id,
         (ARRAY['Trimestrielle','Semestrielle','Annuelle'])[1 + floor(random() * 3)::int],
         current_date - floor(random() * 420 * rf)::int,
         'Équipe cadre de district',
         'Superviseur'
    FROM cibles
  RETURNING id
)
INSERT INTO donnees_demo_tableaux_de_bord SELECT 'ascp_supervisions', id FROM ins;

-- Parcours de formation : 80 % des fiches
WITH cibles AS (
  SELECT a.id FROM ascp a
   WHERE a."fusionneVersId" IS NULL
     AND NOT EXISTS (SELECT 1 FROM ascp_parcours_formation p WHERE p."ascpId" = a.id)
     AND random() < 0.80
), ins AS (
  INSERT INTO ascp_parcours_formation ("ascpId", "anneeEnrolement")
  SELECT id, 2017 + floor(random() * 10)::int FROM cibles
  RETURNING id
)
INSERT INTO donnees_demo_tableaux_de_bord SELECT 'ascp_parcours_formation', id FROM ins;

-- Modules validés : de 20 à 80 % des modules selon l'agent, sur les parcours ajoutés
WITH parcours AS (
  SELECT d.id AS parcours_id, LEAST(0.95, (random() * 0.5 + 0.15) * (0.55 + (abs(hashtext(coalesce(a.adresse_region, ''))) % 100) / 100.0 * 0.9)) AS part
    FROM donnees_demo_tableaux_de_bord d
    JOIN ascp_parcours_formation pf ON pf.id = d.id
    JOIN ascp a ON a.id = pf."ascpId"
   WHERE d.nom_table = 'ascp_parcours_formation'
), ins AS (
  INSERT INTO ascp_validations_module ("parcoursFormationId", "moduleFormationId", "anneeValidation")
  SELECT p.parcours_id, m.id, 2018 + floor(random() * 9)::int
    FROM parcours p CROSS JOIN modules_formation m
   -- `random() + 0 * ...` : le tirage doit dépendre aussi du module, sinon PostgreSQL l'évalue une fois par parcours
   WHERE random() + 0 * length(m.libelle) < p.part
  RETURNING id
)
INSERT INTO donnees_demo_tableaux_de_bord SELECT 'ascp_validations_module', id FROM ins;

-- Besoins de renforcement : 25 % des fiches, 1 à 3 modules
WITH cibles AS (
  SELECT a.id FROM ascp a
   WHERE a."fusionneVersId" IS NULL
     AND NOT EXISTS (SELECT 1 FROM ascp_besoins_renforcement b WHERE b."ascpId" = a.id)
     AND random() < 0.25
), ins AS (
  INSERT INTO ascp_besoins_renforcement ("ascpId", "moduleFormationId")
  SELECT c.id, m.id
    FROM cibles c
    CROSS JOIN LATERAL (
      SELECT id FROM modules_formation
       ORDER BY md5(c.id::text || id::text)
       LIMIT (1 + (ascii(substr(c.id::text, 1, 1)) % 3))
    ) m
  RETURNING id
)
INSERT INTO donnees_demo_tableaux_de_bord SELECT 'ascp_besoins_renforcement', id FROM ins;

-- Dotations : 60 % des fiches ; chaque équipement ou intrant avec une probabilité propre à l'agent
WITH cibles AS (
  SELECT a.id, LEAST(0.95, (random() * 0.5 + 0.1) * (0.55 + (abs(hashtext(coalesce(a.adresse_region, ''))) % 100) / 100.0 * 0.9)) AS part FROM ascp a
   WHERE a."fusionneVersId" IS NULL
     AND NOT EXISTS (SELECT 1 FROM ascp_dotations_ressource d WHERE d."ascpId" = a.id)
     AND random() < 0.60
), ins AS (
  INSERT INTO ascp_dotations_ressource ("ascpId", "ressourceId", "dateAttribution", quantite)
  SELECT c.id, r.id, current_date - floor(random() * 700)::int, 1 + floor(random() * 3)::int
    FROM cibles c CROSS JOIN ressources r
   WHERE random() + 0 * length(r.nom) < c.part
  RETURNING id
)
INSERT INTO donnees_demo_tableaux_de_bord SELECT 'ascp_dotations_ressource', id FROM ins;

-- Activités curatives et préventives : 70 % des fiches
WITH cibles AS (
  SELECT a.id, (0.55 + (abs(hashtext(coalesce(a.adresse_region, ''))) % 100) / 100.0 * 0.9) AS rf FROM ascp a
   WHERE a."fusionneVersId" IS NULL
     AND NOT EXISTS (SELECT 1 FROM ascp_activites x WHERE x."ascpId" = a.id)
     AND random() < 0.70
), modeles(type, libelle, proba) AS (
  VALUES ('CURATIVE', 'Paludisme', 0.85), ('CURATIVE', 'Diarrhée', 0.65), ('CURATIVE', 'Pneumonie', 0.55),
         ('CURATIVE', 'Malnutrition aiguë', 0.35),
         ('PREVENTIVE', 'Sensibilisation à la vaccination', 0.7), ('PREVENTIVE', 'Planification familiale', 0.45),
         ('PREVENTIVE', 'Hygiène et assainissement (WASH)', 0.6), ('PREVENTIVE', 'Distribution de moustiquaires', 0.5)
), ins AS (
  INSERT INTO ascp_activites ("ascpId", type, libelle, periode)
  SELECT c.id, m.type::ascp_activites_type_enum, m.libelle, current_date - floor(random() * 300)::int
    FROM cibles c CROSS JOIN modeles m WHERE random() + 0 * length(c.id::text) < LEAST(0.97, m.proba * c.rf)
  RETURNING id
)
INSERT INTO donnees_demo_tableaux_de_bord SELECT 'ascp_activites', id FROM ins;

-- Coordonnées GPS : 35 % des fiches sans coordonnées (points tirés dans l'emprise du Cameroun)
CREATE TABLE IF NOT EXISTS donnees_demo_gps (id uuid PRIMARY KEY);
WITH cibles AS (
  UPDATE ascp
     SET adresse_geolocalisation = ST_SetSRID(ST_MakePoint(9.5 + random() * 5.5, 2.5 + random() * 10), 4326)
   WHERE "fusionneVersId" IS NULL AND adresse_geolocalisation IS NULL AND random() < 0.35
  RETURNING id
)
INSERT INTO donnees_demo_gps SELECT id FROM cibles;

COMMIT;

SELECT nom_table, count(*) AS lignes_ajoutees FROM donnees_demo_tableaux_de_bord GROUP BY 1 ORDER BY 1;
SELECT 'coordonnées GPS' AS nom_table, count(*) FROM donnees_demo_gps;
