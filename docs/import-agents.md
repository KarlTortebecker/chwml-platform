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

## Retrouver un agent déjà présent

Dans l'ordre : **référence externe**, puis **identifiant national**, puis **CNI**. La référence externe est le matricule du fichier source : c'est elle qui permet de **réimporter la version finale** après le fichier test sans créer de doublon. Si le fichier ne la contient pas, la CNI sert de clé ; sans l'une ni l'autre, chaque passage créerait de nouvelles fiches.

| Mode | Effet |
|---|---|
| Créer ou mettre à jour | Crée l'agent absent, met à jour l'agent présent (mode des reprises rejouables) |
| Création seulement | Rejette toute ligne dont l'agent existe déjà |
| Mise à jour seulement | Rejette toute ligne dont l'agent n'existe pas |

Une cellule vide **n'efface jamais** une valeur existante. Seul ce qui diffère est écrit : un agent déjà conforme au fichier est compté « déjà conforme » et n'est pas réécrit.

## Ce que l'import ne fait jamais

- **Modifier une fiche validée**, fusionnée ou en cours d'examen (soumise, enregistrée, confirmée) : la ligne est « ignorée » avec la raison. La suite d'une fiche validée passe par la demande de modification.
- **Valider** : les fiches importées sont des **brouillons** et suivent la chaîne district, région, DOSTS.
- **Contourner les règles** : chaque fiche passe par la création ou la modification ordinaire (identifiant unique, contrôle de CNI, journal d'audit au nom de l'utilisateur qui importe, périmètre géographique).

## Géographie

La **région** est obligatoire et doit être reconnue (« North West » et « Nord-Ouest » sont équivalents). Le **district** et l'**aire de santé** se déduisent l'un de l'autre quand l'un manque. Un district, une aire, un département ou un arrondissement non reconnu est conservé tel quel avec un avertissement : on ne rejette pas un agent pour une orthographe.

## Lignes rejetées

Date illisible, sexe ou catégorie non reconnus, courriel invalide, nom absent, région absente ou inconnue, référence ou CNI répétée dans le fichier, CNI déjà portée par une autre fiche, agent déjà présent en mode « création seulement », absent en mode « mise à jour seulement », hors du périmètre de l'utilisateur.
