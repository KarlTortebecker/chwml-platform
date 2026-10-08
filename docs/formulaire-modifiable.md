# Formulaire modifiable

Réponse à la demande de la réunion du 02/10/2026 (« pouvoir ajouter, enlever ou éditer des champs »)
et aux décisions de celle du 07/10/2026. Écran **Formulaire de la fiche** (menu, route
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
- **Conditionnel** : un champ ne s'affiche que si un autre champ (liste ou oui / non) prend certaines valeurs. Quand la condition cesse d'être remplie, sa valeur est effacée. Les dépendances circulaires sont refusées.
- **Valeur de liste** : le code est stable ; on peut corriger le libellé, mais on ne peut pas **retirer** une valeur que des fiches portent encore.
- **Désactiver** un champ dont d'autres dépendent est refusé tant que ceux-ci sont actifs.
- **Destiné au reporting** : un champ de type liste, oui / non ou nombre ainsi marqué apparaît dans le tableau de bord analytique (répartition ou statistiques), dans le périmètre et avec les filtres géographiques de l'utilisateur. Rien à développer.
- **Fiche validée** : les champs personnalisés s'y renseignent **directement**, sans demande de modification, avec trace au journal d'audit. Sans cela, un champ ajouté après la reprise ne pourrait jamais être rempli pour les agents déjà validés, c'est-à-dire presque tous. À confirmer avec la DOSTS (question 40 du rapport).
- **Import en masse** : l'import ne connaît pas les champs ajoutés après coup, et un champ obligatoire ne le bloque donc pas.

## Champs de base protégés

Identifiant national, nom et prénom, catégorie et statut, localisation géographique et champs de
validation sont des champs de base : ils ne se modifient pas depuis cet écran (liste arrêtée avec la
DOSTS le 08/10/2026). Les champs personnalisés s'**ajoutent** à ces champs de base.

## Où sont les valeurs

`ascp.champsPersonnalises` (JSON, clé du champ → valeur) et `ascp.versionFormulaire` (version en vigueur
au dernier enregistrement). Définitions : tables `champs_formulaire` et `formulaire_versions`. Le
serveur valide chaque valeur contre la définition en vigueur (type, liste, obligatoire, unique,
condition) ; l'interface n'est qu'un confort.

## API

| Route | Droit | Rôle |
|---|---|---|
| `GET /formulaire` | connecté | Champs actifs et version courante |
| `GET /formulaire/admin` | `FORMULAIRE_MANAGE` | Tous les champs, désactivés compris |
| `POST /formulaire/champs` · `PATCH /formulaire/champs/:id` | idem | Ajouter, modifier |
| `PATCH /formulaire/champs/:id/activation` | idem | Désactiver, réactiver |
| `PUT /formulaire/ordre` | idem | Fixer l'ordre |
| `GET /formulaire/versions` · `/versions/:numero` | idem | Historique, instantané |
| `GET /ascp/analytics/champs` | `ASCP_STATS_READ` | Indicateurs des champs destinés au reporting |

## Hors ligne

La dernière définition connue est gardée sur l'appareil ; l'agent saisit avec le formulaire qu'il a vu
la dernière fois et le serveur tranche à la synchronisation (un champ devenu obligatoire entre-temps
fait refuser la fiche, qui reste corrigeable dans la file).

## Pas encore construit

- **Droits par profil sur un champ** (qui le voit, qui le modifie) : suppose de masquer la valeur dans toutes les réponses de l'API, pas seulement dans l'écran.
- **Champs de base configurables** : libellé, caractère obligatoire, masquage, et surtout les **listes de valeurs des champs existants**. La **liste des 18 organisations contractuelles** reçue le 08/10 doit devenir la première : le champ « Organisation signataire » est encore un texte libre.
- **Colonnes de l'import** pour les champs personnalisés.
- Export croisé incluant les champs personnalisés.
