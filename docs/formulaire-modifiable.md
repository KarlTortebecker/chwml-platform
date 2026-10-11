# Formulaire modifiable

Réponse à la demande de la réunion du 02/10/2026 (« pouvoir ajouter, enlever ou éditer des champs »)
et aux décisions de celle du 07/10/2026. Écran **Outil de collecte** (anciennement « Formulaire de la fiche », renommé après la réunion du 09/10/2026 ; menu, route
`/admin/formulaire`), réservé à la permission `FORMULAIRE_MANAGE`, donnée au seul Gestionnaire
national (le Super-administrateur de la DOSTS).

## Ce que l'administrateur peut faire, sans développeur

| Action | Effet |
|---|---|
| **Ajouter un champ** | Il apparaît aussitôt dans l'écran choisi du formulaire de saisie et sur la fiche détaillée |
| **Modifier un champ** | Libellés (français et anglais), aide, écran, caractère obligatoire ou unique, valeurs d'une liste, condition d'affichage, reporting |
| **Désactiver / réactiver** | Le champ disparaît du formulaire ; **ses données ne sont jamais supprimées** et restent consultables dans le journal d'audit |
| **Réordonner** | Monter ou descendre un champ dans son écran |
| **Historique** | Chaque modification crée une **version** (auteur, date, motif, instantané de tous les champs) ; toutes sont conservées |

Types : texte court, texte long, nombre, date, liste à un choix, liste à plusieurs choix, oui / non.
Les cinq écrans sont ceux du formulaire : identification, localisation, parcours professionnel,
formation, suivi et contrat.

## Règles

- **Identifiant** : minuscules, chiffres et `_`, fixé à la création, jamais modifié. Le type ne change plus non plus.
- **Obligatoire** : exigé à la **création** d'une fiche, quand le champ s'affiche. Une fiche existante, antérieure au champ, reste modifiable sans lui ; si on modifie ce champ, il ne peut plus être vidé.
- **Unique** : deux fiches ne peuvent pas porter la même valeur (texte, nombre, date, liste).
- **Conditionnel** : un champ ne s'affiche que si un autre champ prend certaines valeurs. Ce peut être un **champ ajouté** (liste, oui / non) ou un **champ d'origine** à choix fixe : sexe, statut matrimonial, condition physique, niveau d'éducation, statut, motivation financière, contractualisé, **type de contrat**, et l'organisation signataire (liste). Exemple demandé par la DOSTS : une durée de contrat qui ne s'affiche que si le type de contrat est « temporaire ». Quand la condition cesse d'être remplie (le contrat devient permanent), la valeur du champ conditionnel est effacée, même si l'on ne touche qu'au champ d'origine. Les dépendances circulaires sont refusées, et un identifiant ne peut pas reprendre le nom d'un champ d'origine.
- **Valeur de liste** : le code est stable ; on peut corriger le libellé, mais on ne peut pas **retirer** une valeur que des fiches portent encore.
- **Désactiver** un champ dont d'autres dépendent est refusé tant que ceux-ci sont actifs.
- **Destiné au reporting** : un champ de type liste, oui / non ou nombre ainsi marqué apparaît dans le tableau de bord analytique (répartition ou statistiques), dans le périmètre et avec les filtres géographiques de l'utilisateur. Rien à développer.
- **Fiche validée** : les champs personnalisés s'y renseignent **directement**, sans demande de modification, avec trace au journal d'audit. Sans cela, un champ ajouté après la reprise ne pourrait jamais être rempli pour les agents déjà validés, c'est-à-dire presque tous. À confirmer avec la DOSTS (question 40 du rapport).
- **Import en masse** : l'import ne connaît pas les champs ajoutés après coup, et un champ obligatoire ne le bloque donc pas.

## Champs de base : les régler

L'onglet **Champs de base** liste les champs d'origine du formulaire (36 réglables, 3 protégés) et permet,
pour chacun, de :

| Réglage | Effet |
|---|---|
| **Libellé** (français, anglais) et **aide** | Remplacent le texte d'origine dans le formulaire de saisie |
| **Obligatoire** | Exigé à la **création** d'une fiche (une fiche existante reste modifiable). Impossible sur une case à cocher, et sur un champ masqué |
| **Masqué** | Le champ disparaît du formulaire de saisie ; les données déjà enregistrées restent. Sa colonne est retirée de la grille |
| **Liste de valeurs** | Pour un **texte libre**, remplace la zone de texte par une liste fermée. Le code d'une valeur ne change plus ; une ancienne saisie libre **inchangée** reste acceptée à la modification |
| **Valeur « à préciser »** | Choisir cette valeur (par exemple « Autres ») exige un texte de précision (organisation signataire) |
| **Réinitialiser** | Remet le champ dans l'état prévu par le code |

Chaque réglage crée une **version** du formulaire, comme l'ajout d'un champ personnalisé. Les
énumérations fixées par la base de données (sexe, statut matrimonial, niveau scolaire, type de contrat…)
gardent leurs valeurs : on peut les renommer, les rendre obligatoires ou les masquer, pas en changer la liste.
Les réglages se lisent côté saisie (`GET /formulaire`, clé `base`) et sont contrôlés côté serveur.

### Liste des organisations contractuelles

La liste transmise par la DOSTS le 08/10/2026 est **posée par défaut** sur le champ « Organisation
signataire » (`npm run seed`, rejouable : elle n'écrase jamais une liste retouchée) : Plan International
Cameroon, NAFI, KASAFRO, GTR / RTG SIDA, RISE (paludisme), SHUDASER, HEDECS, Jhpiego, Reach Out Cameroon,
NOLFOWOP, Hope for a Better Future, Positive Vision, Fonds mondial, UHC (Couverture santé universelle),
Medicine for Humanity, EGPAF, SAMARIYA, et **Autres (à préciser)**, qui exige un texte de précision. Le code
stocké est le libellé d'origine, donc lisible dans les exports. La fiche détaillée affiche l'organisation
en toutes lettres, précision comprise.

## Champs de base protégés

Identifiant national, nom et prénom, catégorie et statut, localisation géographique et champs de
validation ne se modifient pas depuis cet écran (liste arrêtée avec la DOSTS le 08/10/2026). Les champs
personnalisés s'**ajoutent** aux champs de base, qui eux se **règlent**.

## Où sont les valeurs

`ascp.champsPersonnalises` (JSON, clé du champ → valeur) et `ascp.versionFormulaire` (version en vigueur
au dernier enregistrement). Définitions : tables `champs_formulaire` et `formulaire_versions`. Le
serveur valide chaque valeur contre la définition en vigueur (type, liste, obligatoire, unique,
condition) ; l'interface n'est qu'un confort.

## API

| Route | Droit | Rôle |
|---|---|---|
| `GET /formulaire` | connecté | Champs actifs, réglages des champs de base et version courante |
| `GET /formulaire/admin` | `FORMULAIRE_MANAGE` | Tous les champs, désactivés compris |
| `POST /formulaire/champs` · `PATCH /formulaire/champs/:id` | idem | Ajouter, modifier |
| `PATCH /formulaire/champs/:id/activation` | idem | Désactiver, réactiver |
| `PUT /formulaire/ordre` | idem | Fixer l'ordre |
| `GET /formulaire/base` · `PUT /formulaire/base/:cle` · `DELETE /formulaire/base/:cle` | idem | Champs de base : lire, régler, réinitialiser |
| `GET /formulaire/versions` · `/versions/:numero` | idem | Historique, instantané (champs personnalisés et réglages de base) |
| `GET /ascp/analytics/champs` | `ASCP_STATS_READ` | Indicateurs des champs destinés au reporting |

## Hors ligne

La dernière définition connue est gardée sur l'appareil ; l'agent saisit avec le formulaire qu'il a vu
la dernière fois et le serveur tranche à la synchronisation (un champ devenu obligatoire entre-temps
fait refuser la fiche, qui reste corrigeable dans la file).

## Pas encore construit

- **Droits par profil sur un champ** (qui le voit, qui le modifie) : suppose de masquer la valeur dans toutes les réponses de l'API, pas seulement dans l'écran.
- **Libellés réglés sur la fiche détaillée** : un libellé modifié s'applique au formulaire de saisie ; la fiche détaillée et les exports gardent le libellé d'origine (sauf l'organisation, affichée en toutes lettres).
- **Colonnes de l'import** pour les champs personnalisés et la liste des organisations.
- Export croisé incluant les champs personnalisés.
