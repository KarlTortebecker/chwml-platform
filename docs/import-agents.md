# Import en masse des agents

Écran **Import des agents** (menu, route `/import-agents`) ; API `POST /ascp/import`.
Réservé au profil qui détient la permission `ASCP_IMPORT` (Gestionnaire national).

## Déroulé

1. Télécharger le **modèle** (CSV) ou préparer un fichier **.csv / .xlsx** (une ligne par agent, 60 000 lignes au plus, 30 Mo au plus).
2. Choisir le **mode** et laisser **Simuler d'abord** activé : le fichier est contrôlé et compté, rien n'est écrit.
3. Lire le résultat : créées, mises à jour, déjà conformes, ignorées, rejetées, avertissements. Le détail des anomalies se télécharge en CSV (numéro de ligne comme dans le fichier).
4. Corriger le fichier, resimuler, puis **lancer l'import réel**. Le traitement se poursuit en arrière-plan (environ 140 fiches créées par seconde) ; la page affiche l'avancement.

## Colonnes

Les colonnes sont reconnues par leur intitulé, sans tenir compte de la casse, des accents ni de la ponctuation. Seul le **nom** est obligatoire. Une colonne inconnue est ignorée et signalée.

| Donnée | Intitulés acceptés (exemples) |
|---|---|
| Référence externe | Référence externe, Référence, Matricule, Identifiant source |
| Identifiant national | Identifiant national, Code ASC |
| CNI | CNI, N° CNI |
| Nom, prénom | Nom, Noms · Prénom, Prénoms |
| Naissance, sexe | Date de naissance (JJ/MM/AAAA, AAAA-MM-JJ ou date Excel) · Sexe, Genre (M, F, Masculin, Féminin) |
| Contact | Téléphone, Téléphone secondaire, Courriel |
| Statut | Statut (Actif, Inactif, Décédé), Date d'effet du statut |
| Autres | Petit nom, Ville de naissance, Nom de la mère, Statut matrimonial, Nombre d'enfants, Condition physique |
| Localisation | Région, Département, District, Arrondissement, Aire de santé, Quartier |
| Catégorie | Catégorie (une ou plusieurs, séparées par `;`), Année de début |

## L'identifiant national est toujours généré

Le code de la forme `ASC-2026-000123` (préfixe, année de création, numéro de séquence) est **attribué par la plateforme** à la création d'une fiche, qu'elle soit saisie à la main ou importée. Il n'est jamais lu dans le fichier : une colonne « Identifiant national » ne sert qu'à **retrouver** une fiche déjà existante. Pour conserver le matricule du fichier source, utiliser la colonne « Référence externe ».

## Retrouver un agent déjà présent

Dans l'ordre : **référence externe**, puis **identifiant national**, puis **CNI**, puis, en secours, le trio **nom, prénom, date de naissance**. La référence externe est le matricule du fichier source : c'est elle qui permet de **réimporter la version finale** après le fichier test sans créer de doublon ; **demandez à la DOSTS un fichier qui en porte une**.

La clé de secours (nom, prénom et date de naissance, sans tenir compte de la casse ni des accents) retrouve un agent quand le fichier n'a rien de mieux : si **un seul** agent correspond, c'est lui (avertissement dans le rapport) ; si **plusieurs** correspondent, la ligne est rejetée, on ne devine pas. Un agent retrouvé ainsi n'a pas son nom, son prénom ni sa date de naissance réécrits. Deux lignes du fichier qui ont les mêmes nom, prénom et date de naissance reçoivent un avertissement « doublon probable ».

| Mode | Effet |
|---|---|
| Créer ou mettre à jour | Crée l'agent absent, met à jour l'agent présent (mode des reprises rejouables) |
| Création seulement | Rejette toute ligne dont l'agent existe déjà |
| Mise à jour seulement | Rejette toute ligne dont l'agent n'existe pas |

Une cellule vide **n'efface jamais** une valeur existante. Seul ce qui diffère est écrit : un agent déjà conforme au fichier est compté « déjà conforme » et n'est pas réécrit.

## Ce que l'import ne fait jamais

- **Modifier une fiche validée**, fusionnée ou en cours d'examen (soumise, enregistrée, confirmée) : la ligne est « ignorée » avec la raison. La suite d'une fiche validée passe par la demande de modification.
- **Valider sans que vous le demandiez** : par défaut, les fiches importées sont des **brouillons** et suivent la chaîne district, région, DOSTS.
- **Contourner les règles** : chaque fiche passe par la création ou la modification ordinaire (identifiant unique, contrôle de CNI, journal d'audit au nom de l'utilisateur qui importe, périmètre géographique).

## Géographie

La **région** est obligatoire et doit être reconnue (« North West » et « Nord-Ouest » sont équivalents). Le **district** et l'**aire de santé** se déduisent l'un de l'autre quand l'un manque. Un district, une aire, un département ou un arrondissement non reconnu est conservé tel quel avec un avertissement : on ne rejette pas un agent pour une orthographe.

## Lignes rejetées

Date illisible, sexe ou catégorie non reconnus, courriel invalide, nom absent, région absente ou inconnue, référence ou CNI répétée dans le fichier, CNI déjà portée par une autre fiche, agent déjà présent en mode « création seulement », absent en mode « mise à jour seulement », hors du périmètre de l'utilisateur.

## Reprise validée par la DOSTS

La DOSTS a décidé (08/10/2026) que les agents du fichier nettoyé sont **déjà validés**. L'option **Marquer les fiches comme validées** (visible seulement pour qui détient le droit de validation finale) les fait passer directement à « validée », sans les quatre étapes. C'est la **seule** exception à la règle « aucune étape sautée » ; elle est tracée au journal d'audit (action VALIDATION, au nom de l'utilisateur) et l'historique des imports l'indique.

**Consigne d'usage** : importer d'abord le **fichier test sans cette option** (les fiches restent des brouillons et se réimportent librement), puis le **fichier final avec**. Une fiche validée n'est plus touchée par un import : une correction ultérieure passe par une demande de modification.

## Fichiers d'essai

`python tools/import/generer-fichiers-test.py` produit, dans `donnees-test/` (ignoré par git), un fichier de 31 887 agents au format .xlsx et .csv avec des anomalies volontaires, une « version finale » pour éprouver la réimportation, un petit fichier en Windows-1252, et un `LISEZ-MOI.txt` qui donne les résultats attendus. Les noms, CNI et téléphones sont fictifs ; seuls les lieux sont réels.
