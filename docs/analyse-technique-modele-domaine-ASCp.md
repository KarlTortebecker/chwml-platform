# Analyse technique — Modèle de domaine du registre ASCp (CHWML)

**Date :** 12 août 2026
**Statut :** Proposé — en revue
**Auteurs :** Daniel NGANTCHOU (Architecte Logiciel), assisté de Claude
**Sources :**
- `docs/CHAI-Cameroon-Cahier-des-Charges-CHWML_20022026.pdf` (§6 à §10)
- `docs/proposition-technique_finale.pdf` (§I.2, §I.7, §II.1)

---

## 1. Contexte

Le cahier des charges CHAI décrit un formulaire ASCp de 70 champs répartis en cinq sections
(Identification, Localisation, Background professionnel, Formation, Suivi-évaluation et
financement — §9), plus des exigences transverses : gestion des rôles (RBAC), journal d'audit,
dédoublonnage, hiérarchies géographiques versionnées et workflow de validation des modifications
(§10).

La proposition technique SNT Partners traduit ces exigences en arbitrages concrets : stack
NestJS/TypeScript + PostgreSQL 15 + PostGIS + React/Ant Design (déjà repris dans le
[README](../README.md)), RBAC hiérarchique calé sur les parties prenantes du §5, et des champs à
validité temporelle plutôt qu'un moteur de versionnement complet des hiérarchies — un choix assumé
d'« économie de développement » (§I.7) pour tenir le plafond budgétaire de 20 000 000 XAF TTC.

Ce document formalise le modèle de domaine qui en découle, présenté sous forme de diagramme de
classes, ainsi qu'une revue croisée architecture / base de données identifiant les points à
trancher avant le cadrage de M1.

Une version interactive de ce diagramme (thème clair/sombre, tables défilables) est publiée en
artifact : demander le lien à jour si besoin, ou régénérer depuis ce document — le contenu du
diagramme mermaid ci-dessous en est la source de vérité versionnée.

---

## 2. Vue d'ensemble — six groupes

Le modèle est organisé en six groupes qui suivent l'ordre du cahier des charges :

| Groupe | Classes | Réf. cahier des charges |
|---|---|---|
| Accès & gouvernance | `Utilisateur`, `Role`, `AuditLog`, `DemandeModification`, `AccordPartage` | §6.1, §6.5, §10 |
| Identification & qualité | `ASCp`, `CategorieASC`, `DoublonCandidat` | §9 section I, §6.3 |
| Référentiel géographique | `Localite`, `StructureSanitaire`, `Affectation`, `ZoneIntervention`, `Adresse` | §9 section II, §10 |
| Parcours professionnel | `BackgroundProfessionnel` | §9 section III |
| Formation & dotations | `ParcoursFormation`, `ModuleFormation`, `ValidationModule`, `Ressource`, `DotationRessource` | §9 section IV |
| Suivi, supervision & financement | `Activite`, `Supervision`, `Contrat`, `DifficulteRencontree` | §9 section V |

---

## 3. Diagramme de classes

```mermaid
classDiagram
    direction TB

    class Utilisateur {
        -UUID id
        -String identifiant
        -String motDePasseHash
        -String statutCompte
        -DateTime derniereConnexion
        +authentifier(motDePasse) Boolean
    }

    class Role {
        -UUID id
        -String libelle
        -String perimetre
        -String permissions
    }

    class AuditLog {
        -UUID id
        -String entiteType
        -UUID entiteId
        -String action
        -DateTime horodatage
        -Json anciennesValeurs
        -Json nouvellesValeurs
    }

    class DemandeModification {
        -UUID id
        -String entiteType
        -UUID entiteId
        -String attribut
        -String ancienneValeur
        -String nouvelleValeur
        -String motif
        -StatutDemande statut
        -Date dateValiditeTemporelle
        +soumettre()
        +approuver()
        +refuser()
    }

    class StatutDemande {
        <<enumeration>>
        Soumise
        EnRevue
        Acceptee
        Refusee
    }

    class AccordPartage {
        -UUID id
        -String partenaire
        -String perimetreAcces
        -Date dateSignature
        -String champsExclus
    }

    class ASCp {
        -UUID id
        -String numeroIdentifiantUnique
        -String numeroCNI
        -String nomComplet
        -String prenom
        -Date dateNaissance
        -String sexe
        -String telephone
        -String statutMatrimonial
        -String conditionPhysique
        -Fichier photo
        -StatutASC statutFonctionnel
        -Date dateEffetStatut
        +genererIdentifiant() String
        +changerStatut(statut, dateEffet)
        +archiver()
    }

    class StatutASC {
        <<enumeration>>
        Actif
        Inactif
        Decede
    }

    class CategorieASC {
        -UUID id
        -String type
        -Date anneeDebut
        -Date anneeFin
    }

    class DoublonCandidat {
        -UUID id
        -Float scoreSimilarite
        -String criteresCompares
        -StatutDoublon statut
        -DateTime dateDetection
        +fusionner()
        +rejeter()
    }

    class StatutDoublon {
        <<enumeration>>
        Detecte
        Confirme
        Rejete
        Fusionne
    }

    class Localite {
        -UUID id
        -String nom
        -String type
        -Geometry geometrie
        -Date validiteDebut
        -Date validiteFin
    }

    class StructureSanitaire {
        -UUID id
        -String nomFOSA
        -String niveau
        -String categorie
        -String statut
        -Point geolocalisation
    }

    class Affectation {
        -UUID id
        -Date dateDebut
        -Date dateFin
    }

    class ZoneIntervention {
        -UUID id
        -Date dateDebut
        -Date dateFin
    }

    class Adresse {
        -Point geolocalisationDomicile
        -String quartierDomicile
    }

    class BackgroundProfessionnel {
        -String niveauScolaire
        -String professionPrincipale
        -String lieuTravailPrincipal
        -Point geolocalisationTravail
        -String competencesInformatiques
        -String competencesLinguistiques
        -String langueLocalePrincipale
    }

    class ParcoursFormation {
        -UUID id
        -Int anneeEnrolement
    }

    class ModuleFormation {
        -UUID id
        -String libelle
        -String categorie
    }

    class ValidationModule {
        -UUID id
        -Int anneeValidation
        -String statutCompletion
    }

    class Ressource {
        -UUID id
        -String nom
        -String categorie
    }

    class DotationRessource {
        -UUID id
        -Date dateAttribution
        -Int quantite
    }

    class Activite {
        -UUID id
        -TypeActivite type
        -String libelle
        -Date periode
    }

    class TypeActivite {
        <<enumeration>>
        Curative
        Preventive
        Promotionnelle
        Rehabilitation
        Rapportage
        Reference
    }

    class Supervision {
        -UUID id
        -String frequence
        -Date dateDerniereSupervision
        -String entiteSuperviseuse
        -String profilSuperviseur
    }

    class Contrat {
        -UUID id
        -Boolean motivationFinanciere
        -Decimal montantMensuel
        -Boolean contractualise
        -String organisationContractuelle
        -Date debutPriseEnCharge
        -Date finContrat
        -String typeContrat
    }

    class DifficulteRencontree {
        -UUID id
        -String type
        -String descriptif
    }

    Utilisateur "*" --> "1" Role : porte
    Utilisateur "1" --> "*" AuditLog : produit
    Utilisateur "1" --> "*" DemandeModification : soumet
    Utilisateur "0..1" --> "*" DemandeModification : examine
    Utilisateur "*" --> "0..1" StructureSanitaire : affecte a
    AccordPartage "1" --> "*" Role : cadre

    ASCp "1" *-- "1..*" CategorieASC : declinee en
    ASCp "1" *-- "1" Adresse : reside a
    ASCp "1" *-- "1" BackgroundProfessionnel : decrit par
    ASCp "1" *-- "1" ParcoursFormation : suit
    ASCp "1" --> "0..*" Activite : mene
    ASCp "1" --> "0..*" Supervision : objet de
    ASCp "1" --> "0..1" Contrat : remunere par
    ASCp "1" --> "0..*" DifficulteRencontree : rencontre
    ASCp "1" --> "1..*" Affectation : historique de rattachement
    ASCp "1" --> "*" ZoneIntervention : couvre
    ASCp "1" --> "*" DotationRessource : recoit
    ASCp ..> StatutASC : utilise
    DemandeModification "*" --> "1" ASCp : porte sur
    DoublonCandidat "*" --> "1" ASCp : ascpA
    DoublonCandidat "*" --> "1" ASCp : ascpB
    DoublonCandidat ..> StatutDoublon : utilise

    Affectation "*" --> "1" StructureSanitaire : vers
    ZoneIntervention "*" --> "1" Localite : localite couverte
    Adresse "*" --> "1" Localite : quartier
    StructureSanitaire "*" --> "1" Localite : aire de sante
    Localite "0..1" --> "*" Localite : hierarchise

    ParcoursFormation "1" --> "*" ValidationModule : valide
    ValidationModule "*" --> "1" ModuleFormation : porte sur
    DotationRessource "*" --> "1" Ressource : concerne

    Activite ..> TypeActivite : utilise
```

Ce modèle est une proposition de départ pour la conception détaillée, pas un schéma de base de
données final.

---

## 4. Choix de modélisation à confirmer

1. **Adresse normalisée via `Localite` hiérarchique** plutôt que six champs plats
   (région → quartier) répétés sur `ASCp` et `StructureSanitaire`. Réduit la redondance mais
   suppose que `Localite` couvre proprement les six niveaux et les cas où seule la localisation
   GPS est connue.

2. **`Localite` et `StructureSanitaire` comme données de référence synchronisées** depuis la MFL
   plutôt que saisies dans CHWML — cohérent avec le cadre d'intégration MFL « fourni au démarrage
   du contrat » (proposition, §6). À confirmer : sens de synchronisation et propriétaire de la
   donnée en cas de conflit.

3. **`AuditLog` et `DemandeModification` référencent leur cible de façon polymorphe**
   (`entiteType` + `entiteId`) pour couvrir ASCp, Localite et StructureSanitaire sans dupliquer le
   modèle de workflow — le §10 du cahier des charges applique le même mécanisme de demande de
   modification aux trois types d'entité. *(Nuancé en §5 ci-dessous — la persistance diffère du
   modèle de domaine.)*

4. **`Affectation` porte la validité temporelle du rattachement FOSA** (dateDebut/dateFin) au lieu
   d'un moteur de versionnement complet des hiérarchies — reprend directement l'arbitrage
   budgétaire du §I.7 de la proposition (« économie de développement »).

5. **`Ressource` fusionne équipements et intrants/médicaments** (champs 48–49 du cahier des
   charges) derrière un attribut `categorie`, pour éviter deux classes quasi identiques avec la
   même pivot de dotation.

6. **`Role` est une classe, pas une énumération** : la matrice RBAC du §5 de la proposition lui
   attribue des droits et un périmètre géographique propres (national / régional / district / aire
   de santé), qui varient indépendamment du compte utilisateur.

---

## 5. Revue croisée — architecture & administration de base de données

Relecture à deux voix (architecture logicielle / DBA) portant sur la persistance et
l'infrastructure — le modèle de domaine de la section 3 reste valide tel quel. Deux points
contredisent une hypothèse explicite de la proposition technique et méritent d'être remontés avant
le cadrage de M1.

| Sujet | Constat | Recommandation |
|---|---|---|
| `AuditLog` / `DemandeModification` | Référence polymorphe (`entiteType` + `entiteId`) : aucune contrainte ne garantit que la cible existe encore après une suppression logique ou une fusion de doublons. | Garder le modèle de domaine polymorphe, mais persister en tables d'audit **par agrégat** (`ascp_audit_log`, `localite_audit_log`…) avec de vraies FK. |
| `numeroIdentifiantUnique` | Le §10 exige un identifiant système anti-doublon ; un UUID seul n'est pas exploitable par un ECD sur le terrain. | UUID technique en interne + code métier lisible (région-district-séquence) généré par une séquence PostgreSQL dédiée, pas en couche applicative. |
| `Localite` (hiérarchie) | Auto-référence simple : une jointure récursive région → quartier se dégrade avec le volume, alors que les tableaux de bord (§6.7) doivent être ventilables par niveau. | Extension `ltree` de PostgreSQL (ou closure table) plutôt qu'un `WITH RECURSIVE` naïf. |
| `AuditLog` (volumétrie) | « Toutes les opérations » sont journalisées (§6.5) ; des snapshots JSON complets grossissent vite sur 30 000 à 40 000 fiches actives. | Partitionnement mensuel + politique de rétention/archivage — à faire valider par CHAI, le cahier des charges ne la précise pas. |
| Chiffrement au repos ⚠️ écart proposition | La proposition (§I.7) annonce un « chiffrement natif PostgreSQL/disque » — PostgreSQL n'a pas de TDE natif intégré. | `pgcrypto` au niveau colonne pour les champs sensibles (CNI, téléphone, données de santé) + chiffrement disque OS (LUKS) en complément. |
| Disponibilité 99,5 % ⚠️ écart proposition | La proposition (§2) retient « un seul serveur/VM » ; un engagement à ≤ 3,5 h d'indisponibilité/mois n'est pas tenable sans redondance. | Réplique standby (streaming replication PostgreSQL) dès le socle — pas en extension après le pilote. |
| `DoublonCandidat` | Détection de similarité nom/prénom/téléphone (§6.3) sur un jeu initial de 31 887 agents déjà connu pour contenir des doublons. | `pg_trgm` (index GIN + `similarity()`) + schéma de staging pour l'import initial, fusion en production après scoring. |
| `ASCp.photo` | Champ « Fichier » — un blob en base pénalise les sauvegardes, la réplication et la taille de l'instance. | Référence/URI vers un stockage objet ou le système de fichiers du serveur MINSANTE ; la colonne DB ne garde que le chemin. |

---

## 6. Hors périmètre du diagramme

MFL, DHIS2, ISS, Superset et le médiateur OpenHIM interviennent comme systèmes externes consommés
ou alimentés via API REST / HL7 FHIR (proposition, §I.6) — ils ne sont pas modélisés ici comme
classes du domaine. Un diagramme de séquence ou de composants séparé serait plus adapté pour
représenter ces échanges.

---

## 7. Décisions ouvertes / prochaines étapes

- [ ] Valider ou amender les 6 choix de modélisation (§4) avec l'équipe technique.
- [ ] Trancher les 8 points de la revue DB/infra (§5), en particulier les deux écarts avec la
      proposition technique (chiffrement, disponibilité) — impact potentiel sur le dimensionnement
      matériel MINSANTE à demander dès M1.
- [ ] Formaliser les décisions retenues en ADR (`docs/ADR/`), à la suite d'[ADR-001](ADR/ADR-001-monorepo.md).
- [ ] Dériver le schéma TypeORM (`backend/src/**/*.entity.ts`) une fois le modèle validé.
