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
| Soumettre au district (étape 1) | ✔ | — | — | — | ✔ | ✔ | — |
| Enregistrer, district (étape 2) | ✔ | — | — | — | ✔ | — | — |
| Confirmer, région (étape 3) | ✔ | — | — | ✔ | — | — | — |
| Valider, DOSTS (étape finale) | ✔ | — | — | — | — | — | — |
| Rejeter avec motif | à l'étape de son niveau | — | — | à l'étape région | à l'étape district | — | — |
| Soumettre une demande de modification | ✔ | — | — | — | ✔ | ✔ | — |
| Approuver / refuser une demande | ✔ | — | — | ✔ | ✔ | — | — |
| Doublons : consulter / fusionner | ✔ / ✔ | — | ✔ / — | ✔ / — | ✔ / ✔¹ | — | — |
| Importer des agents en masse (CSV / Excel) | ✔ | — | — | — | — | — | — |
| Modifier le formulaire de la fiche (champs, listes, versions) | ✔ | — | — | — | — | — | — |
| Indicateurs et exports agrégés | ✔ | ✔ | ✔ | ✔ | ✔ | — | ✔ (masqué) |
| Journal d'audit | ✔ | ✔ | ✔ | — | — | — | — |
| Comptes, rôles et périmètres | ✔ | ✔ | — | — | — | — | — |
| Référentiel géographique (gestion) | ✔ | ✔ | — | — | — | — | — |

L'import en masse et le formulaire modifiable ne figurent pas dans le tableau 2 du manuel : ils sont réservés au Gestionnaire national (le Super-administrateur de la DOSTS, décisions du 07 et 08/10/2026). Voir `docs/import-agents.md` et `docs/formulaire-modifiable.md`.

¹ Le manuel (tableau 2) ne cite pour le district que consulter, approuver/rejeter et
exporter. La création, la modification et la fusion qu'il avait déjà sont conservées
faute de contre-indication explicite : **à confirmer avec la DOSTS**.
  *Confirmé à la réunion du 09/10/2026 : le chef d'aire est l'autorité habilitée à enregistrer un ASC ; en son absence, le chef de district y est autorisé.*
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

## Chaîne de validation (construite le 03/10/2026)

Réponse de la DOSTS : *enregistrement au district, confirmation à la région, validation à
la DOSTS*, **obligatoire pour chaque fiche**.

```
BROUILLON ─soumettre→ SOUMISE ─enregistrer→ ENREGISTREE ─confirmer→ CONFIRMEE ─valider→ VALIDEE
    ↑                    │ rejeter (avec motif)   │ rejeter                │ rejeter
    └────── A_CORRIGER ←─┴────────────────────────┴────────────────────────┘
```

- Aucune étape ne peut être sautée, **même par le Gestionnaire national**, qui les enchaîne une à une.
- Chaque étape exige sa permission (`ASCP_SUBMIT`, `ASCP_REGISTER`, `ASCP_CONFIRM`, `ASCP_VALIDATE`)
  **et** se fait dans le périmètre géographique de l'affectation. Seul le gestionnaire national valide.
- Un rejet exige un motif, renvoie la fiche à son auteur (`A_CORRIGER`) ; il la corrige et la
  resoumet, la chaîne repart de l'étape district.
- Pendant l'examen (soumise, enregistrée, confirmée), l'auteur ne modifie plus la fiche ; district,
  région et DOSTS peuvent la corriger.
- Une fiche validée est terminale : la suite passe par le workflow de demande de modification (§10).
- Chaque pas est journalisé (`SOUMISSION`, `ENREGISTREMENT`, `CONFIRMATION`, `VALIDATION`, `REJET`).
- Vérifié contre l'API avec de vrais comptes bornés (contributeur, district, région, DOSTS) et par
  `validation-workflow.spec.ts` (15 tests).

**Choix que le manuel ne tranche pas** (à confirmer en réunion hebdomadaire) : un rejet renvoie à
l'auteur, pas à l'étape précédente ; une fiche rejetée repart du district ; le rejet d'une fiche
déjà validée n'existe plus (c'était possible avant : la suite passe par une demande de modification).

## Ce que le manuel demande et qui n'est pas encore construit

1. **Délais et relances** : POS-01 (10 jours ouvrables pour l'ECD, relance automatique),
   POS-02 (statut signalé sous 30 jours), notification du contributeur à l'approbation, au rejet
   ou à la demande de correction. Le canal de notification reste à choisir.
2. **Création des comptes sur demande hiérarchique** (POS-05) : aujourd'hui seul l'administrateur
   crée les comptes, sans circuit de demande ni délai de 5 jours.
3. **Modification du formulaire** (POS-04, et §10 du cahier des charges « gérer les attributs »,
   obligatoire) : ajout, retrait ou édition de champs et de listes de valeurs par le Secrétariat
   technique après approbation du comité de pilotage. Le formulaire actuel est codé en dur.
4. **Tableau de bord public** (§2.6) : seuls deux compteurs sont publics (page de connexion) ; pas
   encore de répartitions par région, district, sexe, statut.

## Incohérences du manuel à lever avec la DOSTS

- Le texte annonce **cinq profils** et le tableau 2 en liste **six** ; le point focal
  régional, décrit au §2.3.2 et dans la matrice RACI, **n'y figure pas**. Il est conservé.
- Le tableau 2 donne au gestionnaire national la « configuration des rôles » et la
  « gestion des utilisateurs », et POS-05 les confie à « l'administrateur » (système).
  Les deux ont ces droits ici.
- Le manuel parle de **chef d'aire de santé** ; le code historique du rôle est
  `RESPONSABLE_FOSA` (une FOSA n'est pas une aire de santé). Renommer le code est
  possible mais touche les comptes existants.
