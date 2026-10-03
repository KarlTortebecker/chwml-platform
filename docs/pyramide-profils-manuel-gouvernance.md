# Pyramide des profils — alignement sur le manuel de gouvernance

Source : *LMASC — Gouvernance, suivi-évaluation* (§2.3 structure à quatre niveaux,
§2.5 tableau 2 « Profils d'accès », §2.6 partage des données, POS-01 à POS-06).
Demande de la réunion du 02/10/2026 : « respecter la pyramide interne spécifiée dans
le manuel de gouvernance, avec les permissions et niveaux de users qui y sont indiqués ».

## Profils du manuel et rôles de l'application

| Niveau | Profil du manuel | Structure | Rôle applicatif (code) | Périmètre |
|---|---|---|---|---|
| Central | Gestionnaire national | DOSTS | `ADMIN_NATIONAL` | national |
| Central | Administrateur système | CI | `ADMIN_SYSTEME` *(nouveau)* | national |
| Central | Contrôleur qualité | CIS | `UNITE_SIS_AUDIT` | national |
| Régional | Point focal régional (§2.3.2) | DRSP | `POINT_FOCAL_REGIONAL` | région |
| District | District | ECD | `EQUIPE_CADRE_DISTRICT` | district |
| Aire de santé | Contributeur | Chef d'aire de santé | `RESPONSABLE_FOSA` | aire de santé |
| Tous | Utilisateur en lecture | tous | `PARTENAIRE_TECHNIQUE` | configurable |

Les **codes** des rôles existants sont conservés (comptes, e2e et affectations en base
n'ont pas à migrer) ; les **libellés** et les descriptions suivent le vocabulaire du
manuel. Les rôles créés depuis l'administration ne sont jamais touchés par l'alignement.

## Permissions (catalogue = `permissions.constants.ts`)

| Droit | Gest. national | Admin. système | Contrôleur qualité | Point focal rég. | District | Contributeur | Lecture |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| Consulter les fiches | ✔ | — | ✔ | ✔ | ✔ | ✔ | — |
| Créer une fiche | ✔ | — | — | — | ✔¹ | ✔ | — |
| Modifier une fiche | ✔ | — | — | — | ✔¹ | ✔² | — |
| Valider / rejeter une fiche | ✔ | — | — | ✔ | ✔ | — | — |
| Soumettre une demande de modification | ✔ | — | — | — | ✔ | ✔ | — |
| Approuver / refuser une demande | ✔ | — | — | ✔ | ✔ | — | — |
| Doublons : consulter / fusionner | ✔ / ✔ | — | ✔ / — | ✔ / — | ✔ / ✔¹ | — | — |
| Indicateurs et exports agrégés | ✔ | ✔ | ✔ | ✔ | ✔ | — | ✔ (masqué) |
| Journal d'audit | ✔ | ✔ | ✔ | — | — | — | — |
| Comptes, rôles et périmètres | ✔ | ✔ | — | — | — | — | — |
| Référentiel géographique (gestion) | ✔ | ✔ | — | — | — | — | — |

¹ Le manuel (tableau 2) ne cite pour le district que consulter, approuver/rejeter et
exporter. La création, la modification et la fusion qu'il avait déjà sont conservées
faute de contre-indication explicite : **à confirmer avec la DOSTS**.
² Sur une fiche déjà validée, toute modification passe par une demande examinée
(workflow §10), jamais en direct.

Toutes ces permissions s'exercent **dans le périmètre géographique de l'affectation**
(lecture, statistiques, synchro hors ligne, création, modification, validation) : un
chef d'aire du Sud ne peut modifier que des agents du Sud, une cible hors périmètre est
refusée.

`masquageChampsSensibles` : l'administrateur système et l'utilisateur en lecture ne
voient jamais de champs nominatifs ; le contrôleur qualité, qui consulte « l'ensemble
des données » pour son contrôle, les voit.

Garde-fou : `permissions.constants.spec.ts` verrouille ces règles (8 tests) ; seuls le
gestionnaire national et l'administrateur système changent rôles et périmètres
(POS-05).

## Ce que le manuel demande et qui n'est pas encore construit

1. **Chaîne de validation à trois étapes** (aire de santé → district → région → central).
   Aujourd'hui une fiche passe de brouillon à validée en un seul geste, par tout porteur
   de `ASCP_VALIDATE` dans son périmètre. La chaîne demande des états intermédiaires
   (soumise, validée district, validée région, validée) et une règle sur qui peut
   sauter une étape.
2. **Délais et relances** : POS-01 (10 jours ouvrables pour l'ECD, relance automatique),
   POS-02 (statut signalé sous 30 jours), notification du contributeur à l'approbation,
   au rejet ou à la demande de correction.
3. **Création des comptes sur demande hiérarchique** (POS-05) : aujourd'hui seul
   l'administrateur crée les comptes, sans circuit de demande ni délai de 5 jours.
4. **Modification du formulaire** (POS-04, et §10 du cahier des charges « gérer les
   attributs », obligatoire) : ajout, retrait ou édition de champs et de listes de
   valeurs par le Secrétariat technique après approbation du comité de pilotage. Le
   formulaire actuel est codé en dur.
5. **Tableau de bord public** (§2.6) : seuls deux compteurs sont publics (page de
   connexion) ; pas encore de répartitions par région, district, sexe, statut.

## Incohérences du manuel à lever avec la DOSTS

- Le texte annonce **cinq profils** et le tableau 2 en liste **six** ; le point focal
  régional, décrit au §2.3.2 et dans la matrice RACI, **n'y figure pas**. Il est conservé.
- Le tableau 2 donne au gestionnaire national la « configuration des rôles » et la
  « gestion des utilisateurs », et POS-05 les confie à « l'administrateur » (système).
  Les deux ont ces droits ici.
- Le manuel parle de **chef d'aire de santé** ; le code historique du rôle est
  `RESPONSABLE_FOSA` (une FOSA n'est pas une aire de santé). Renommer le code est
  possible mais touche les comptes existants.
