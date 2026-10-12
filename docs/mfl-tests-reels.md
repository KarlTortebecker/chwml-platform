# Synchronisation MFL : ce qui est livré et ce qu'il faut pour tester la vraie MFL

Mise à jour du 12/10/2026. Complète `docs/interoperabilite-MFL-S16-S18.md` (le contrat de la MFL tel que
décrit par le manuel de Fassi, v2.0 du 21/04/2026).

## 1. Ce qui est livré

Un client de la MFL et une synchronisation des formations sanitaires (FOSA), développés **d'après le manuel**
et éprouvés contre un **simulateur local** qui en reproduit le contrat. **Rien n'a été essayé contre la vraie MFL.**

| Élément | Où | Rôle |
|---|---|---|
| Client | `backend/src/mfl/mfl.client.ts` | Login (Basic OpenHIM + compte MFL), jeton gardé en mémoire, réauthentification sur 401/403, délai réglable, erreurs lisibles sans identifiants |
| Lecture du format DHIS2 | `mfl.parser.ts` | Unités d'organisation → FOSA, chaîne région › département › district › commune › aire reconstituée par `Parent.Id`, coordonnées lues dans l'export FHIR |
| Rapprochement | `mfl.rapprochement.ts` | Retrouve l'aire de santé (ou le district) de chaque FOSA dans **notre** référentiel, par le nom, sans rien créer |
| Synchronisation | `mfl-sync.service.ts` | Création et mise à jour des FOSA, désactivation à la suspension (jamais de suppression), rapport détaillé, simulation, mode complet ou incrémental (`PatchDate`) |
| API | `POST /mfl/connexion/tester`, `GET /mfl/etat`, `POST /mfl/synchronisations`, `GET /mfl/synchronisations` | Réservée à la permission `REFERENTIEL_MANAGE` (gestionnaire national et administrateur système) |
| Simulateur | `tools/mfl-simulateur/` | Faux OpenHIM + MFL, alimenté par notre référentiel, avec des écarts volontaires |
| Tests | `backend/src/mfl/*.spec.ts` (30 tests) | Analyse du format, rapprochement, client contre un serveur HTTP local |

**Ce que la synchronisation écrit :** les FOSA (`structures_sanitaires`) et un journal (`synchros_mfl`).
**Ce qu'elle n'écrit pas :** la géographie. Nos districts et aires viennent du shapefile de la DOSTS et portent les
périmètres des rôles ; la hiérarchie de la MFL est seulement **comparée** (rapport : combien de régions,
départements, districts, communes et aires de la MFL existent chez nous, et lesquelles manquent).

**Prudences intégrées :** une simulation (rien n'est écrit) est le comportement par défaut de l'API ; une FOSA
n'est jamais supprimée ; une FOSA suspendue est fermée (`validiteFin`), et rouverte seulement si c'est la
synchronisation qui l'avait fermée ; les FOSA qui disparaissent d'un export complet sont comptées et laissées
actives tant qu'on ne demande pas de les fermer ; sur un export partiel (`PatchDate`), une FOSA déjà connue garde
son rattachement et une FOSA nouvelle hérite de celui des FOSA de la même aire MFL.

### Configuration (variables d'environnement, jamais dans le dépôt)

| Variable | Rôle |
|---|---|
| `MFL_BASE_URL` | Adresse de l'OpenHIM (exemple du manuel : `https://openhim.minsante.cm:4443`) |
| `MFL_OPENHIM_USER`, `MFL_OPENHIM_PASSWORD` | Compte applicatif créé sur l'OpenHIM |
| `MFL_USER`, `MFL_PASSWORD` | Compte applicatif créé dans la MFL |
| `MFL_TIMEOUT_MS` | Délai par appel (défaut 90 000 ; le login du manuel met 7 s) |
| `MFL_STATUT_VALIDATION` | Défaut `Validee` : seules les FOSA validées. Vide : toutes |
| `MFL_COORDONNEES` | `false` pour ne pas appeler l'export FHIR (coordonnées GPS) |
| `MFL_ATTRIBUTS_JSON` | Remplace les identifiants d'attributs DHIS2 relevés dans le manuel, par exemple `{"statut":"xxxx"}` |
| `MFL_SYNC_INTERVALLE_HEURES` | Vide ou 0 : pas de synchronisation planifiée. Sinon, incrémentale toutes les N heures |

Sur le serveur de test, ces variables se placent dans le fichier `.env` non versionné à côté de
`docker/docker-compose.server.yml`, qui les transmet à l'API.

## 2. Ce qu'il me faut pour tester la vraie MFL

### A. Accès (bloquant)

| # | Besoin | Pourquoi | À demander à |
|---|---|---|---|
| 1 | **Adresse de l'OpenHIM** de l'environnement à utiliser (recette, de préférence, sinon production) | `MFL_BASE_URL` | M. Metouke, qui contacte le consultant de la MFL |
| 2 | **Identifiants OpenHIM** (nom et mot de passe d'un client applicatif créé pour CHWML) | En-tête `Authorization: Basic` de chaque appel | Idem |
| 3 | **Identifiants MFL** d'un compte applicatif, de niveau **Central**, dont les routes autorisées comprennent `/fosas/exporter/dhis` et `/fosas/exporter/fhir` | Le login renvoie les routes et le niveau du compte : un compte régional ne verrait qu'une région. La lecture seule suffit | Idem |
| 4 | **Joignabilité réseau** : l'OpenHIM est-il accessible depuis Internet, ou seulement depuis le réseau du MINSANTE ? Faut-il autoriser l'adresse IP de notre serveur de test, ou passer par un VPN ? | Sans cela, le serveur de test ne peut pas appeler la MFL, seul un poste du MINSANTE le peut | Cellule informatique du MINSANTE |
| 5 | **Certificat TLS** : certificat public, ou autorité interne ? Dans ce cas, le certificat racine (`.pem`) | Sinon l'appel échoue (« certificat non reconnu »). Se règle par `NODE_EXTRA_CA_CERTS`, jamais en désactivant la vérification | Idem |
| 6 | **Données de recette** si possible : un environnement avec des FOSA fictives | Éviter d'essayer l'écriture sur de vraies données. À noter : nous ne faisons que **lire**, `POST /fosas/creer` n'est jamais appelé | M. Metouke |

Un seul de ces accès manquant suffit à bloquer l'essai. Les identifiants se transmettent par un canal sûr
(pas par la liste de diffusion) et ne sont jamais inscrits dans le dépôt ni dans les documents.

### B. Un échantillon réel (pour confirmer ce que le manuel ne dit pas)

| # | Besoin | Ce que cela lève |
|---|---|---|
| 7 | Une réponse réelle de `/fosas/exporter/dhis`, même de quelques dizaines de FOSA, obtenue par le bouton « Exporter au format DHIS » du front de la MFL ou par l'API. Idem pour `/fosas/exporter/fhir`. Aucune donnée personnelle : ce sont des formations sanitaires | Identifiants d'attributs réels, **niveaux de la hiérarchie dans l'export** (le manuel ne donne pas le niveau de chaque unité : je le déduis de la profondeur, cinq niveaux au-dessus de la FOSA), présence des parents, forme de `Code` |
| 8 | **Quel identifiant fait foi** pour une FOSA : le `Code` (`CE025L149`), le GUID porté en attribut, ou l'`Id` DHIS2 ? Ils ne seront attribués qu'après la mise à jour de la carte sanitaire et l'import de la liste dans la MFL | Clé de rapprochement définitive (`codeMfl`). En attendant, la clé est l'`Id` DHIS2 puis le `Code` |
| 9 | **Volume et délais** : environ 6 000 FOSA validées ; un export complet tient-il en une réponse ? limite de taille, durée maximale ; durée de vie du jeton ; limites de débit | Délai à régler, éventuelle pagination à gérer |
| 10 | **Sens de `PatchDate`** : couvre-t-il les suspensions et les suppressions, ou faut-il un export complet périodique ? | Fréquence des exports complets (seuls à voir les FOSA disparues) |
| 11 | **Valeurs possibles** : attribut Suspension (le manuel ne montre que « Active »), Fonctionnelle, Légalité, Validation | Règles de désactivation. Je retiens : suspendue = toute valeur autre que « Active » ; non fonctionnelle (« Non ») = conservée et signalée |
| 12 | **Communes** : celles de la MFL sont-elles la liste officielle ? rattachement exact à l'arrondissement ou au département | La MFL porte les communes ; leur liste peut alimenter notre référentiel, aujourd'hui vide. Le rapport de synchronisation les compte déjà |
| 13 | Un **contact technique** chez Fassi, par M. Metouke | Lever les points du manuel qui se révéleront ambigus |

### C. Décisions de la DOSTS qui conditionnent le résultat

- Que faire des FOSA **non validées** dans la MFL ? (par défaut : ignorées)
- Les FOSA **non fonctionnelles** ou **illégales** restent-elles proposées dans le formulaire ? (par défaut : proposées, signalées dans le rapport)
- La synchronisation doit-elle tourner **seule** (planifiée, quotidienne par exemple) ou seulement à la demande d'un administrateur ?

## 3. Procédure du premier essai réel

1. Renseigner les six variables (§1), redémarrer l'API.
2. `POST /mfl/connexion/tester` : doit rendre `ok: true`, le niveau « Central » et les deux routes d'export. Une erreur
   précise **quel compte** est refusé (OpenHIM, MFL) ou si l'adresse est injoignable.
3. `POST /mfl/synchronisations` avec `{ "mode": "COMPLET", "simuler": true }` : rapport sans aucune écriture.
   À lire : nombre de FOSA, part rattachée à une aire de santé, motifs de non-rattachement, régions, districts et
   aires de la MFL absents de notre référentiel, communes de la MFL, avertissements.
4. Si le rapport est cohérent, relancer avec `"simuler": false`. Rejouer ensuite le même appel : il doit
   répondre « 0 mise à jour ».
5. Passer en `INCREMENTAL` (la date de reprise est celle de la dernière synchronisation réussie, avec dix
   minutes de recouvrement), puis, si la DOSTS le souhaite, activer `MFL_SYNC_INTERVALLE_HEURES`.
6. Me transmettre le rapport de l'essai (il ne contient ni identifiants ni jeton).

## 4. Ce que le simulateur ne prouve pas

Il reproduit le contrat du manuel (deux autorisations, `POST /login`, `GET /fosas/exporter/dhis` et `/fhir`,
filtres `StatutValidation`, `PatchDate`, `IdRegion`). Tout le reste est une **hypothèse** :

- l'export complet contient toute la hiérarchie, de la région à la FOSA, dans une seule liste ;
- le niveau d'une unité se déduit de sa profondeur ;
- avec `PatchDate`, seules les FOSA modifiées reviennent, sans leurs parents ;
- la valeur « Active » de l'attribut Suspension, et toute autre valeur = suspendue ;
- l'`Id` DHIS2 est stable d'un export à l'autre ;
- les identifiants d'attributs du manuel (`aT1Statut01`, `bU2Catego01`… ; le dernier se lit `Iruyd7Mfl03` ou
  `lruyd7Mfl03` sur la capture) sont ceux de la vraie MFL ;
- pas de pagination ; jeton valable plusieurs minutes.

### Lancer le simulateur

Hors Docker : `node tools/mfl-simulateur/serveur.mjs` puis `MFL_BASE_URL=http://localhost:4443` et les identifiants
affichés au démarrage (`SIM_*` pour les changer). Avec l'API dans Docker, le plus simple est de le copier et de le
lancer dans le conteneur de l'API (`docker cp`, puis `docker exec -d chwml_api node …`). Pour tester le mode
incrémental : `node tools/mfl-simulateur/muter.mjs` renomme une FOSA, en suspend une et en ajoute une.

Le simulateur n'est pas fait pour le serveur de test : les FOSA qu'il invente ne doivent jamais s'y retrouver.
