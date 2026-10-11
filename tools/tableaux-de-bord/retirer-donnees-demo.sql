-- Retire les lignes ajoutées par donnees-demo.sql (et seulement elles).
--   wsl docker exec -i chwml_postgres psql -U chwml -d chwml_dev -v ON_ERROR_STOP=1 < retirer-donnees-demo.sql
\set ON_ERROR_STOP on
BEGIN;

DELETE FROM ascp_contrats WHERE id IN (SELECT id FROM donnees_demo_tableaux_de_bord WHERE nom_table = 'ascp_contrats');
DELETE FROM ascp_supervisions WHERE id IN (SELECT id FROM donnees_demo_tableaux_de_bord WHERE nom_table = 'ascp_supervisions');
DELETE FROM ascp_validations_module WHERE id IN (SELECT id FROM donnees_demo_tableaux_de_bord WHERE nom_table = 'ascp_validations_module');
DELETE FROM ascp_parcours_formation WHERE id IN (SELECT id FROM donnees_demo_tableaux_de_bord WHERE nom_table = 'ascp_parcours_formation');
DELETE FROM ascp_besoins_renforcement WHERE id IN (SELECT id FROM donnees_demo_tableaux_de_bord WHERE nom_table = 'ascp_besoins_renforcement');
DELETE FROM ascp_dotations_ressource WHERE id IN (SELECT id FROM donnees_demo_tableaux_de_bord WHERE nom_table = 'ascp_dotations_ressource');
DELETE FROM ascp_activites WHERE id IN (SELECT id FROM donnees_demo_tableaux_de_bord WHERE nom_table = 'ascp_activites');
UPDATE ascp SET adresse_geolocalisation = NULL WHERE id IN (SELECT id FROM donnees_demo_gps);

DROP TABLE IF EXISTS donnees_demo_tableaux_de_bord;
DROP TABLE IF EXISTS donnees_demo_gps;
COMMIT;
SELECT 'données de démonstration retirées' AS resultat;
