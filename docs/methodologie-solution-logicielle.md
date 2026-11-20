# Méthodologie de mise en place de la solution logicielle (LMASC)

*Texte à reprendre dans le rapport préliminaire, partie « Méthodologie ». Version du 30/10/2026.*

## 1. Cadrage

Le travail est parti du cahier des charges de la plateforme et des échanges avec la DOSTS : réunions de cadrage, compte rendu du 9 octobre, réponses écrites de la DOSTS aux questions du 3 et du 20 octobre. Chaque décision (chaîne de validation des fiches, fichier d'agents réimportable, règles des indicateurs) a été consignée dans un suivi de développement, pour qu'elle reste traçable.

## 2. Construction de la plateforme

La plateforme est une application web avec une interface (React) et un service de données (NestJS) adossé à une base PostgreSQL géographique (PostGIS). Elle a été développée par incréments courts : un ensemble de fonctions (fiche de l'agent, import, validation, tableaux de bord, cartographie) est livré, testé, puis ajusté selon les retours de la DOSTS. Chaque modification est versionnée et passe par des tests automatiques avant d'être déployée sur l'environnement de test.

## 3. Constitution de la base des ASC

1. **Réception.** La DOSTS a fourni la base des agents sous forme d'un export brut du formulaire de collecte (ODK) : 40 854 lignes.
2. **Évaluation.** Chaque version reçue a été analysée avant import : doublons, champs manquants, valeurs incohérentes, écriture des régions, districts et aires de santé.
3. **Alignement géographique.** Les noms de régions, départements, arrondissements, districts et aires de santé ont été rapprochés du référentiel national des districts et aires de santé. Les écritures différentes ont été rapprochées automatiquement (accents, chiffres romains, fautes de frappe), puis les cas restants ont été soumis à la DOSTS dans un tableau de confirmation. Après sa réponse, 99,95 % des agents sont rattachés à un district et à une aire du référentiel.
4. **Import.** La base a été importée dans la plateforme avec un mode simulation préalable. Les fiches importées restent au statut « Brouillon » tant que la chaîne de validation ne les a pas validées. L'import est rejouable : un même fichier ne crée pas de doublon.
5. **Résultat.** 40 723 agents de santé communautaires sont enregistrés dans la plateforme.

## 4. Indicateurs et tableaux de bord

Les indicateurs sont calculés directement à partir de la base, avec les règles validées par la DOSTS (par exemple : un agent est supervisé régulièrement si sa dernière supervision est plus récente que le délai de sa fréquence de supervision). Les résultats sont présentés par région, département, arrondissement, district et aire de santé, sous forme de graphiques et de cartes. Les captures du rapport sont produites par un script automatique : une image par indicateur, avec sa légende, ses valeurs et la carte entière du Cameroun, y compris l'Extrême-Nord.

## 5. Cartographie

Les cartes reprennent les contours des régions, départements, arrondissements, districts et aires de santé. Le module de cartographie du Dr Wasnyo (couverture des ASC, ratios par catégorie) a été intégré à la plateforme : ses couches sont rattachées aux mêmes aires de santé que la base des agents.

## 6. Contrôle de la qualité

- Tests automatiques sur l'import, les indicateurs et les couches cartographiques.
- Vérification des totaux de chaque indicateur contre un comptage direct dans la base.
- Rapport d'anomalies après chaque import : lignes rejetées, avertissements, aires non rapprochées.

## 7. Limites connues

- Les fiches ne sont pas encore validées : les indicateurs portent sur la base importée, pas sur des données certifiées.
- La classification rurale ou urbaine de 321 aires de santé est une estimation, à valider par la DOSTS.
- 21 agents restent sans rattachement géographique complet (Bonis-Nkolbikon : 19 agents, deux aires fusionnées dans la source ; Ouesso : 2 agents hors du pays).
- Le GPS du lieu de travail est connu pour 55,9 % des agents seulement, et celui du domicile n'est pas renseigné dans la base reçue.
