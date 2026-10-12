# Interopérabilité avec la MFL — cadrage S16 / S18

Sources : *MFL – Manuel d'interopérabilité* (Fassi, v2.0 du 21/04/2026, 20 p.) et
*MFL – Manuel utilisateur et administrateur* (Fassi, 20/01/2026, 157 p., module 8
« Interopérabilité » lu ; modules 1 à 7 parcourus par leur sommaire). Rien ci-dessous
n'a été testé contre une MFL réelle : les points marqués **(à confirmer)** le sont.

## 0. Mise à jour du 11/10/2026 : la MFL est livrée, rien ne bloque l'interopérabilité

Précision de la DOSTS (Dr Sonfack, 11/10/2026), qui corrige ce que nous avions compris :

- La MFL est **une application finalisée et livrée**. Il lui manque, de l'avis de la DOSTS,
  des modules importants, mais cela **n'empêche ni son utilisation ni son interopérabilité**
  avec le reste du système. Nous ne sommes donc **pas en attente de la finalisation de la MFL**.
- Le manuel d'interopérabilité déjà transmis (§1 et §2 ci-dessous) est **le document de référence** :
  il contient ce qu'il faut pour développer. Si un point manque, M. Metouke contacte le
  consultant qui a développé la MFL.
- Ce qui n'existe pas encore : la **liste des FOSA avec leur identifiant MFL**. Elle viendra après
  la mise à jour de la carte sanitaire : la DOSTS remettra la liste des FOSA, qui sera importée
  dans la MFL, laquelle attribuera un identifiant MFL à chacune.

Conséquences pour le développement :

1. Le **client MFL** (§4, étape 1) peut être écrit dès maintenant d'après le manuel, avec un
   simulateur local (réponses DHIS2 enregistrées) pour l'éprouver.
2. Le **rapprochement des FOSA** (étape 3) ne peut être complet qu'après la mise à jour de la carte
   sanitaire : en attendant, `StructureSanitaire.codeMfl` reste vide et le rattachement des agents se
   fait sur le libellé. La synchro devra rapprocher par nom (et localisation) puis renseigner `codeMfl`.
3. Il reste malgré tout à obtenir pour tester contre la vraie MFL : l'URL de l'OpenHIM, les
   identifiants OpenHIM (client) et MFL (compte applicatif de niveau central). Le manuel dit comment
   s'en servir, pas comment les obtenir : à demander à M. Metouke avec les questions du §6.

## 1. Ce que la MFL est et comment on lui parle

- Application Fassi : back-end .NET 8 (CQRS/MediatR), base **SQL Server**, front Angular.
  Les systèmes tiers n'y accèdent **que par OpenHIM** ; les humains par le front.
- Fournis par le MINSANTE, à demander : URL de l'OpenHIM (`{{baseadress}}`), identifiants
  OpenHIM (client), identifiants MFL (compte applicatif).
- **Authentification en deux temps** :
  1. `POST {base}/login` — en-tête `Authorization: Basic <OpenHIM user:pass>`, corps
     `{ "Username", "Password" }` (compte MFL). Réponse : `token`, `tenants[]`
     (`code`, `nom`, `idRegion`, `idDistrict`, `readOnlyValue`), `urls[]` autorisées, `roles[]`.
  2. Chaque appel suivant porte **deux** autorisations : `Authorization: Basic` (OpenHIM)
     et `Authorization2: <token>` (MFL). Durée de vie du jeton : non documentée **(à confirmer)**.
- **Tenants** = niveaux d'accès Central / Régional / District. Même idée que nos périmètres
  géographiques : un compte de synchronisation « Central » lit tout.

## 2. Contrat d'API observé

| Usage | Appel | Remarques |
|---|---|---|
| Lire les FOSA, format DHIS2 | `GET /fosas/exporter/dhis` | `organisationUnits[]` : `Id`, `Name`, `ShortName`, `Code`, `OpeningDate`, `Parent.Id`, `AttributeValues[]` |
| Lire les FOSA, format FHIR | `GET /fosas/exporter/fhir` | `Bundle` de `Organization` : `identifier`, `active`, `type`, `name`, `address` (state = région, district, city), extensions localisation/statut/tutelle/catégorie, latitude/longitude |
| Créer une FOSA | `POST /fosas/creer` | jeton Bearer ; pas de besoin identifié côté CHWML |
| Import de masse | Excel, feuille « FOSA », colonnes A–M | A = identifiant IASO, B nom, C aire, D district, E région, F GPS, G fonctionnelle, H statut, I tutelle, J catégorie, K localisation, L commune, M département. **Ligne ignorée si département, commune ou district est vide.** |

Filtres communs aux deux lectures : `IdRegion`, `IdDistrict`, `IdAireSante`, `Libelle`, `Type`,
`Description`, `Search`, `Numero`, `Categorie` (A–F, 1–6), `Statut`
(Publique, ParaPublique, PriveeConfessionnelle, PriveeLaique), `EstFonctionnel`, `Tutelle`
(MINSANTE, MINDEF, MINJUSTICE, DGSN, Autre), `Localisation` (Rural/Urbain),
`StatutValidation` (NonValidee, EnAttenteDeValidation, Validee), **`PatchDate`** (création ou
modification depuis cette date : c'est le levier de la synchronisation incrémentale).

Attributs DHIS2 portés par chaque FOSA : statut, catégorie, tutelle, type de FOSA,
fonctionnelle, localisation, légalité, suspension, statut de validation, et un identifiant MFL
(GUID). Les identifiants d'attributs doivent exister dans le DHIS2 cible pour qu'il importe.

Volumétrie visible dans les captures : ~6 000 FOSA validées.

## 3. Correspondance avec le modèle CHWML

| MFL | CHWML | Écart |
|---|---|---|
| Région → Département → District de santé → **Commune** → Aire de santé → FOSA | `Localite` : région → département → (arrondissement \| district) → aire de santé → quartier ; `StructureSanitaire` (FOSA) | La MFL place la **commune** entre district et aire ; nous avons **arrondissement** (branche administrative) et **district** (branche sanitaire) en parallèle. Question ouverte du CdC déjà notée (ARRONDISSEMENT/commune/MFL). |
| FOSA `Code` / `Numero` / identifiant MFL (GUID) | `StructureSanitaire.codeMfl` | **Trois identifiants** vus dans les manuels (`OU014L044` en DHIS2, `CE025L149` en FHIR, un GUID en attribut) : lequel est stable ? |
| Statut Publique/ParaPublique/Privée… | `categorie` PUBLIC/PRIVEE + `statut` | La distinction confessionnelle/laïque et parapublique est aplatie chez nous. |
| Catégorie A–F / 1–6, tutelle, type, rural/urbain | `niveau`, (rien) | Catégorie et tutelle n'ont pas de colonne ; à ajouter si le client les veut dans les tableaux de bord. |
| Suspension, légalité, `EstFonctionnel` | `validiteFin` | Une FOSA suspendue ou fermée ne doit pas disparaître ; à traduire en désactivation, pas en suppression. |
| Latitude/longitude (souvent 0,0) | `geolocalisation` | Traiter `0,0` comme « inconnu ». |

L'export **DHIS2** est la meilleure source : il porte la hiérarchie (`Parent.Id`) jusqu'à la
FOSA. L'export FHIR n'a ni département ni aire de santé.

## 4. S16 — synchronisation MFL et reprise du registre

> **État au 12/10/2026 :** les étapes 1 à 4 ci-dessous sont **codées et éprouvées contre un simulateur**
> (`backend/src/mfl`, `tools/mfl-simulateur`), pas encore contre la vraie MFL. Deux écarts avec le plan :
> la synchronisation **n'écrit pas la géographie** (elle compare la hiérarchie de la MFL à notre référentiel et
> le dit dans le rapport, pour ne pas toucher aux identifiants qui portent les périmètres) et elle clé les FOSA
> sur l'identifiant DHIS2 puis sur le code. Détails, configuration et besoins pour l'essai réel :
> `docs/mfl-tests-reels.md`. L'étape 5 (reprise des agents) reste à faire.

Prérequis : accès OpenHIM + compte MFL de niveau Central, réponse aux questions du §6.

1. **Client MFL** (`MflClient`) : login, cache du jeton, appel `exporter/dhis` avec `PatchDate`,
   nouvelle tentative avec réauthentification sur 401, journal de chaque échange.
2. **Rapprochement de la géographie** : `Localite.codeSource` = identifiant MFL de l'unité.
   Réutiliser l'import CSV existant (`POST /geographie/localites/import-csv`, idempotent par
   `codeSource`, modes CREATION / MISE_A_JOUR / UPSERT, rapport `{crees, misAJour, ignores, rejets}`)
   comme moteur : la synchro MFL produit les lignes, l'import les applique.
3. **Structures sanitaires** : upsert par `codeMfl` ; désactivation par `validiteFin` quand la
   MFL les suspend ou les ferme ; jamais de suppression physique (des ASCp y sont rattachés).
4. **Reprise incrémentale** : mémoriser la date de dernière synchro réussie, la rejouer avec un
   recouvrement (comme `/ascp/sync`), tâche planifiée + déclenchement manuel + rapport.
5. **Rattachement des ~31 887 agents existants** : c'est un chantier distinct de la MFL
   (fichier source à fournir, nettoyage, dédoublonnage — voir `DoublonsService`). Il dépend de 2
   et 3 pour rattacher chaque agent à une aire de santé / FOSA valides ; les libellés
   inconnus sont rejetés dans le rapport plutôt que devinés.
6. **Effet sur le périmètre** : les périmètres des rôles (`perimetreLocaliteId`) s'appuient sur
   ces localités ; la synchro MFL doit préserver les identifiants existants (mise à jour, pas
   recréation), sinon les affectations perdent leur référence.

## 5. S15 / S18 — interopérabilité sortante

- **OpenHIM** : l'application est à la fois *client* de la MFL (ci-dessus) et, pour S15,
  *fournisseur* (`Practitioner` FHIR R4) : il faudra un client et un canal OpenHIM dédiés, avec
  leurs propres identifiants. Prévoir un environnement OpenHIM de test.
- **DHIS2 / IASO / ISS (S18)** : les manuels ne décrivent que la lecture des FOSA. L'identifiant
  IASO figure en colonne A de l'import Excel : c'est le pivot probable FOSA ↔ IASO ↔ DHIS2, à
  faire confirmer. Les spécifications d'échange d'ASCp restent à obtenir de CHAI.
- Les profils FHIR/DHIS2 du côté ASCp ne peuvent pas être figés avant la réponse au §6.

## 6. Questions à poser (Fassi / MINSANTE / CHAI)

1. Identifiant stable d'une FOSA : `Code`, `Numero` ou GUID ? Sont-ils identiques entre DHIS2 et FHIR ?
2. Pagination et volume : `exporter/dhis` renvoie-t-il tout d'un bloc ? Limite de taille, délai ?
3. Durée de vie du jeton `Authorization2` ; limites de débit ; politique de comptes de service.
4. `PatchDate` couvre-t-il les **suppressions/suspensions**, ou faut-il un export complet périodique ?
5. Équivalence commune / arrondissement dans la hiérarchie ; où sont les départements dans l'export FHIR ?
6. Un environnement de **recette** de la MFL/OpenHIM est-il disponible, avec des données fictives ?
7. Le MINSANTE autorise-t-il CHWML à **écrire** dans la MFL (`/fosas/creer`) ou seulement à lire ?
8. Identifiants IASO/DHIS2 : qui les maintient, et la MFL est-elle la source de référence ?
9. Source des ~31 887 agents existants : format, propriétaire, date de gel.

## 7. Risques

- **Dépendance externe** : sans accès OpenHIM et compte MFL, S16 ne peut pas être testé de bout en bout ;
  prévoir un simulateur local (réponses DHIS2 enregistrées) pour développer en attendant.
- **Qualité des données MFL** : coordonnées à 0,0, lignes incomplètes, doublons de FOSA ; le rapport
  de synchro doit les compter, pas les masquer.
- **Divergence de hiérarchie** (commune vs arrondissement) : la trancher avant d'importer, sinon
  les périmètres et les rattachements d'ASCp seront à reprendre.
- **Sécurité** : deux couples d'identifiants (OpenHIM, MFL) à stocker hors dépôt (variables
  d'environnement / secrets de déploiement), jamais dans les fichiers de configuration versionnés.
