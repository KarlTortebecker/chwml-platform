# Suivi du développement — CHWML Platform

> SNT Partners × CHAI Cameroun / MINSANTE-DOSTS  
> Stack : NestJS 11 + PostgreSQL 15 + React 18 + Ant Design

---

## Sprints terminés

### S1 — Socle technique ✅
- Monorepo NestJS / React / Docker Compose
- PostgreSQL 15 + PostGIS + Redis 7
- Auth JWT (login, refresh, guard)
- Structure des modules backend (acces, ascp, géographie, gouvernance, référentiels)

### S2 — RBAC ✅
- 6 rôles : `ADMIN_NATIONAL`, `POINT_FOCAL_REGIONAL`, `EQUIPE_CADRE_DISTRICT`, `RESPONSABLE_FOSA`, `PARTENAIRE_TECHNIQUE`, `UNITE_SIS_AUDIT`
- `UserRoleAssignment` avec `dateFin` pour expiration temporelle des affectations
- Guards `JwtAuthGuard` + `PermissionsGuard`, décorateur `@RequirePermissions`
- Seed des rôles, permissions et matrice d'affectation
- Endpoint `GET /acces/menu` : menu dynamique selon permissions effectives

### S3 — Registre ASCp (CRUD de base) ✅
- Entité `ASCp` avec 20+ champs (identification, localisation, statut, catégorie)
- CRUD : `POST`, `GET /ascp`, `GET /ascp/:id`, `PATCH /ascp/:id`
- Workflow de validation : `PATCH /ascp/:id/valider`, `PATCH /ascp/:id/rejeter`
- Frontend : tableau paginé, filtres région/statut, recherche, stats (4 cartes)
- E2E Playwright : 30/30 tests passants

### S4 — Filtres et recherche ✅
- Debounce 350 ms sur la recherche texte (fix stale closure avec `useRef`)
- Fix spinner infini sur erreur de chargement des agents
- `QueryAscpDto` avec `page`, `limit`, `region`, `statut`, `search`

### S5 — Gestion des utilisateurs (admin) ✅
- Backend : `GET /users`, `POST /users`, `PATCH /users/:id`, `PATCH /users/:id/reset-password`, `PATCH /users/:id/desactiver`, `PATCH /users/:id/activer`
- Permissions `USER_CREATE`, `USER_READ`, `USER_UPDATE`, `USER_DEACTIVATE`
- Frontend : tableau avec avatars initiales colorées, colonnes Utilisateur / Rôle(s) / Statut / Créé le / Actions
- Modals : création deux sections (Identité / Accès), édition, reset mot de passe avec alert warning
- Popconfirm désactiver / réactiver, tooltips sur toutes les actions
- Protection : impossible de se désactiver ou réinitialiser son propre compte
- Fix `VITE_API_URL=/api/v1` (URL relative → proxy Vite → WSL Docker)

#### S5.1 — Gestion RBAC des utilisateurs ✅
- Drawer "Gérer les rôles" : carte utilisateur (avatar + email + statut), liste des affectations actives + révocation par Popconfirm
- Ajout d'un rôle filtré (rôles déjà assignés exclus du select)
- Utilisation de `POST /acces/affectations` et `DELETE /acces/affectations/:id`
- Note : `perimetreLocaliteId` reporté à S11 (dépend du référentiel géographique)

#### S5.2 — Responsive & Export ✅
- Refonte responsive complète (smartphone, tablette, desktop) via `useBreakpoint()` Ant Design
- Sidebar mobile : `Drawer` au lieu du `Sider` fixe (`AppLayout.tsx`)
- `ExportModal.tsx` : filtres pré-remplis depuis le datatable actif, batch fetch 500 enreg./requête, barre de progression
- Export Excel via `xlsx` (static import), impression PDF via iframe caché (sans popup blocker)
- Backend : `@Max(500)` sur `QueryAscpDto.limit`
- Correction astérisques requis rouges : `labelRequiredMarkColor` dans le thème Ant Design

### Correctifs transversaux ✅
- **Fix filtre région ASCp** : `base.adresse = { region }` au lieu de `base.adresse_region` dans `ascp.service.ts` (embedded TypeORM attend le chemin objet, pas le nom de colonne)
- **Fix proxy Vite** : `vite.config.ts` proxy `/api` → WSL IP ; `api.ts` baseURL relative `/api/v1`
- **Pagination modulable** : sélecteur 10 / 20 / 50 / 100 par page sur les listes ASCp et Utilisateurs, avec compteur `X–Y sur Z`

### S6 — Fiche détail ASCp ✅
- Backend `findOneDetail()` : chargement complet en parallèle (catégories, parcours de formation + modules validés, activités, supervisions, contrats, difficultés rencontrées) — distinct de `findOne()` interne (léger, utilisé par valider/rejeter/update)
- Frontend `AgentDetailPage.tsx` réécrit avec 4 onglets Ant Design :
  - **Onglet I** — Identification & Localisation (données perso, contacts, CNI, FOSA, statut)
  - **Onglet II** — Background professionnel & Catégories ASCp
  - **Onglet III** — Parcours de formation (modules validés, année d'enrôlement)
  - **Onglet IV** — Suivi, supervision & financement (activités, supervisions, contrats, difficultés)
- Responsive : header compact sur mobile, boutons icône seul

### S7 — Sécurité : changement de mot de passe à la première connexion ✅
- Champ `mustChangePassword: boolean` (default false) sur l'entité `User`
- Lors d'un reset admin → `mustChangePassword = true`
- Flag renvoyé dans la réponse login, stocké dans `auth.store.ts`
- `LoginPage.tsx` : redirige vers `/change-password` si flag actif
- `ProtectedRoute.tsx` : guard bloque toute navigation tant que le mot de passe n'est pas changé
- Page `ChangePasswordPage.tsx` (hors layout, standalone) : 3 champs, validation client, appelle `POST /auth/change-password`, remet le flag à false, redirige vers `/dashboard`
- Endpoint `POST /auth/change-password` dans `auth.controller.ts` (JWT requis)

---

### S8 — Administration dynamique des rôles & permissions ✅
- Objectif : permettre la création de nouveaux rôles sans développement, depuis l'interface admin
- Backend : 6 nouvelles méthodes dans `acces.service.ts` (`creerRole`, `modifierRole`, `supprimerRole`, `getPermissionsRole`, `assignerPermission`, `revoquerPermission`) + repo `RolePermission` injecté
- 6 nouvelles routes dans `acces.controller.ts` : `POST/PATCH/DELETE /acces/roles`, `GET/POST/DELETE /acces/roles/:id/permissions` — protégées par `ACCES_ROLE_ASSIGN`
- `supprimerRole` vérifie les affectations actives avant suppression (évite les orphelins)
- `assignerPermission` idempotente (pas de doublon si appelée deux fois)
- Frontend `RolesAdminPage.tsx` : tableau des rôles, modal création/édition, Drawer permissions (checkboxes groupées par ressource, diff ajout/suppression en parallèle)
- Popconfirm suppression avec message d'erreur si rôle encore assigné à des utilisateurs
- Route `/admin/roles` + item menu "Rôles & Permissions" (`SafetyCertificateOutlined`) visible ADMIN_NATIONAL / ADMIN

---

### S9 — Saisie complète multi-étapes ✅
- Formulaire en 5 étapes (sections I–V du §9), **création et édition** : les sections IV et V n'étaient saisissables qu'à la création, une erreur de module ou de contrat restait donc définitive
- `CreateAscpDto` / `UpdateAscpDto` couvrant les champs 34 (zone d'intervention), 48-49 (équipements et intrants, via le catalogue `Ressource` seedé aux listes exactes du CdC), 56-57 (besoins en renforcement, entité `BesoinRenforcement`)
- Upload de photo ASCp, identifiant national généré dans la transaction de création
- **Sécurité** : `PATCH /ascp/:id` était typé `Partial<CreateAscpDto>` — un type utilitaire TS n'étant pas une classe à l'exécution, la `ValidationPipe` globale ne s'appliquait pas et `valide` / `codeAscp` / `creeParId` étaient injectables. Corrigé par `UpdateAscpDto extends PartialType(...)`
- `update()` : géométries PostGIS extraites comme en création, `valideParId` n'est plus écrasé par l'éditeur, collections liées réellement mises à jour

### S10 — Workflow DemandeModification ✅
- Service + contrôleur + DTOs : `POST/GET/PATCH /gouvernance/demandes`, `/en-attente/count`, `/approuver`, `/refuser`
- Toute modification d'une fiche validée crée une demande **par attribut** (statut `SOUMISE`) au lieu de s'appliquer ; le PATCH répond `{ demandeCreee, demandes, nombreAttributs }`
- Modification d'une demande possible tant qu'elle n'a pas été examinée ; `commentaireExamen` restitué au demandeur (obligatoire au refus)
- Liste blanche d'attributs : `valide`, `codeAscp`, `id`, `creeParId`, `valideParId` et les horodatages ne peuvent pas faire l'objet d'une demande — sans quoi un porteur de `DEMANDE_CREATE` + `DEMANDE_REVIEW` validerait une fiche sans `ASCP_VALIDATE`
- Frontend `/demandes` : liste filtrable, drawer d'examen avec diff avant/après, badge des demandes en attente
- ⚠️ **Réserve** : l'approbation n'est pas encore bornée par périmètre géographique (dépend de `perimetreLocaliteId`) — un point focal régional peut approuver hors de sa région

### S11 — Référentiel géographique ✅
- CRUD `Localite` sur les 6 niveaux (région → département → district → arrondissement → aire de santé → quartier), cohérence hiérarchique contrôlée, `cheminHierarchique` propagé aux descendants
- Désactivation par `validiteFin` plutôt que suppression physique (§10 « ajouter, modifier, désactiver »)
- Import CSV idempotent par `codeSource`, modes `CREATION` / `MISE_A_JOUR` / `UPSERT`, rapport `{crees, misAJour, ignores, rejets}`, point de sauvegarde SQL par ligne pour qu'une ligne fautive n'annule pas l'import
- Endpoints structures sanitaires (FOSA) + seed des 10 régions et 58 départements
- Frontend `/admin/localites` ; le formulaire ASCp consomme la cascade à la place de la liste de régions codée en dur

### S12 — Journal d'audit ✅
- `GET /ascp/:id/historique` : `AscpAuditLog` était alimentée mais **aucun endpoint ne la lisait**
- Actions `VALIDATION` / `REJET` / `CHANGEMENT_STATUT` distinctes de `MODIFICATION`, via surcharge d'action dans l'`AsyncLocalStorage` d'audit
- Entités liées auditées (catégories, contrat, activités, dotations…), rattachées à l'ASCp via `entiteSource`
- Fin du double journal à la création (`codeAscp` généré dans la transaction)
- Frontend : onglet « Historique » sur la fiche + page `/audit` avec diff avant/après lisible
- Menu latéral piloté par `GET /acces/menu` (dette S2 soldée) — le catalogue est volontairement plat, une entrée porteuse d'enfants deviendrait un sous-menu non cliquable

---

### Charte graphique CSU / MINSANTE (2026-09-25)
- Retour client : revoir logo et charte graphique. Palette centralisée dans `frontend/src/theme/brand.ts` (vert `#0c7d41`, rouge `#c22127`, jaune `#fddf1c`, bleu `#057ed3`, relevés sur le logo CSU et le flyer du Forum SSP) ; thème Ant Design, graphiques (`SERIE_CATEGORIELLE`), tags et pages alignés dessus, violet/orange/cyan retirés
- Logo CSU (détouré, `frontend/public/brand/`) sur connexion, changement de mot de passe, sidebar, favicon ; bandeau tricolore vert/rouge/jaune
- ⚠️ **Logo MINSANTE non fourni** : déposer `frontend/public/brand/minsante.png` (fond transparent), il s'affichera partout sans modification de code. Typographie officielle également à confirmer (Inter conservée)

### Périmètre géographique en lecture et en écriture (2026-09-26)
- `PerimetreService` : périmètre national si une affectation active n'est pas bornée, sinon les localités des affectations (niveau, nom, **chemin matérialisé**) ; **refus par défaut** sans affectation exploitable
- Une fiche se rattache par son `adresse.quartierId` (chemin de la localité, y compris un périmètre « quartier ») ; les libellés dénormalisés ne servent qu'aux fiches sans `quartierId`
- Lecture : liste, `GET /ascp/sync`, facettes, fiche, historique, `/ascp/stats`, `/ascp/analytics`. Écriture : création, modification (y compris déplacement vers une autre zone), validation, rejet, changement de statut. Hors périmètre = 404 (comme une fiche inexistante) ; cible hors périmètre = 403
- Vérifié avec de vrais comptes bornés (point focal régional, équipe cadre de district) contre l'API en marche : voir tests `perimetre-geo.spec.ts` et `perimetre.service.spec.ts` pour la logique
- Reste : `DoublonsService` (liste et fusion) n'est pas borné ; un rôle sans `ASCP_UPDATE` (point focal régional) ne peut pas modifier, indépendamment du périmètre — à trancher avec le client
- Hors ligne : contrôle de version sous verrou de ligne, saisie pendant l'envoi conservée, 502/503/504 = coupure ; cascade géographique d'édition retrouvée par les libellés

### Cadrage interopérabilité MFL (2026-09-26)
- `docs/interoperabilite-MFL-S16-S18.md` : contrat d'API de la MFL (OpenHIM, double autorisation, exports DHIS2/FHIR, `PatchDate`), correspondance avec notre modèle, plan S16, questions à poser à Fassi / MINSANTE / CHAI. Bloquant : accès OpenHIM + compte MFL, et trancher commune vs arrondissement
- **Précision du 11/10/2026** (Dr Sonfack) : la MFL est livrée et son interopérabilité possible ; nous n'attendons pas sa finalisation. Seule manque la liste des FOSA avec identifiant MFL, qui viendra après la mise à jour de la carte sanitaire. Le client MFL peut donc être développé maintenant (voir le §0 du document de cadrage) ; identifiants OpenHIM et MFL à demander à M. Metouke

### Client MFL et synchronisation des FOSA (2026-10-12)
- **Livré** : module `backend/src/mfl` (client OpenHIM + MFL, lecture de l'export DHIS2 et des coordonnées FHIR, rapprochement avec nos districts et aires, synchronisation complète ou incrémentale, simulation, journal `synchros_mfl`), API `/mfl/*` réservée à `REFERENTIEL_MANAGE`, migration `SynchroMfl`, 30 tests, simulateur dans `tools/mfl-simulateur`
- **Éprouvé sur le simulateur** (2 514 FOSA) : simulation sans écriture ; chargement complet (2 414 FOSA rattachées à leur aire, 100 à leur district faute d'aire reconnue, 2 155 coordonnées) ; rejeu = 0 mise à jour ; export incrémental (3 FOSA : une créée, une renommée, une suspendue puis rouverte au passage suivant) ; MFL injoignable = échec lisible sans identifiants dans le journal
- **Pas de test contre la vraie MFL** : il faut l'adresse de l'OpenHIM, des identifiants OpenHIM et MFL de niveau central, la joignabilité réseau depuis le serveur de test, le certificat TLS et un échantillon réel d'export. Liste complète dans `docs/mfl-tests-reels.md` §2
- **Choix** : la géographie n'est pas réécrite (comparaison seulement) ; une FOSA n'est jamais supprimée ; seule la DOSTS dira quel identifiant fait foi (code, GUID ou `Id`) après la mise à jour de la carte sanitaire
- Reste : reprise des ~44 000 agents (fichier de la DOSTS), écran d'administration de la synchronisation (aujourd'hui par l'API), charger les communes de la MFL dans notre référentiel une fois leur liste validée

### Base nettoyée v2 de la DOSTS (2026-10-20)
- **Bilan** : `docs/bilan-base-v2-2026-10-20.md` (40 764 lignes). Colonne REGION ajoutée (plus aucun rejet pour région absente), CNI de remplissage vidées (10 776 → 57), dates de délivrance lisibles (10 041 → 1 078), plus aucune ligne sans nom, 90 lignes retirées (doublons probables). **Inchangé** : département, arrondissement et commune absents, aires inconnues (5 969 agents), 4 956 naissances au 1er janvier, supervision « mensuelle » et contrats incomplets
- **Régression de la v2** : les distributeurs communautaires (2 116), mentors TB (51) et papas champions (13) ont été rangés sous « Autre » (4 001 « Autre » contre 1 818) ; leur intitulé reste dans la colonne `AUTRE_CAT_ASC`
- **Import** : la précision de « Autre » est lue et conservée (`ascp_categories.precisionAutre`, migration `PrecisionCategorie`, affichée sur la fiche) ; les trois catégories sont reprises quand la précision les nomme sans ambiguïté. 4 tests de plus (49)
- **Pas encore importée** : les fiches de la v1 sont validées donc intouchables par l'import ; charger la v2 suppose de vider les fiches du poste de développement (sauvegarde faite : `chwml-sauvegardes/chwml_dev_avant_v2_2026-10-20.dump`)
- **Tableau « ASC par DS, AS, catégorie, statut » reçu le 20/10** : identique à la v2 ligne à ligne (40 764) ; les feuilles PAR_AIRE et PAR_DISTRICT omettent 61 agents (catégorie et statut non renseignés) ; compte un agent une seule fois (priorité ASCp), la plateforme dans chacune de ses catégories. Sert de contrôle de réception de l'import (`docs/bilan-base-v2-2026-10-20.md` §5)
- **v3 de la base (20/10, 15 h 45)** : mêmes 40 764 lignes, deux colonnes de plus (département, arrondissement). Corrige les dates de délivrance sans CNI, CNI de remplissage, téléphones, e-mails, fréquences multiples ; dégrade les contrats (199 agents passés « contractualisé : oui » sans données de contrat). Le département contredit l'arrondissement pour 2 065 agents (« Yaoundé I » dans la Lékié) : l'import retient désormais le département de l'arrondissement, reconnaît 3 écritures de départements et les chiffres romains jusqu'à VIII ; 55 tests. `docs/bilan-base-v2-2026-10-20.md` §6, classeur `donnees-test/anomalies-base-v3.xlsx`
- **v4 de la base (21/10, 8 h 36)** : 40 724 lignes. CNI répétées 302 → 0, doublons nom-prénom-naissance 24 → 2, contrats décrits sans contractualisation 1 778 → 0, département renseigné à 100 % et cohérent (reste Maga, corrigé à l'import), arrondissement à 54 % mais propre. Inchangé : enrôlement 2026 (35 %), aires inconnues (5 963 agents), catégories en « Autre ». Le tableau de la DOSTS (v3) ne correspond plus (40 agents). `docs/bilan-base-v2-2026-10-20.md` §7, classeur `donnees-test/anomalies-base-v4.xlsx`
- **v5 de la base (22/10)** : mêmes 40 724 lignes que la v4, trois colonnes modifiées : 11 271 années d'enrôlement « 2026 » vidées (valeur par défaut), 3 281 arrondissements ajoutés (62,2 % renseignés ; 25 039 rattachés au référentiel, 297 en clair), 186 agents de Maga ramenés au Mayo-Danay. Département 100 % cohérent. Aucun changement de code nécessaire. `docs/bilan-base-v2-2026-10-20.md` §8, classeur `donnees-test/anomalies-base-v5.xlsx`
- **v5 corrigée** (`donnees-test/base ASC nettoyees format import v5 corrigee.xlsx`, hors dépôt) : 7 030 arrondissements déduits du contour des aires (fiabilité ~95 % mesurée sur les aires déjà renseignées), 3 916 orthographes alignées sur le référentiel, espaces parasites retirés ; feuille `Corrections` à valider par la DOSTS. 79,5 % d'arrondissements renseignés, 32 177 rattachés à l'import. `docs/bilan-base-v2-2026-10-20.md` §8
- **Liste des aires du Dr Wasnyo chargée (28/10)** : `tools/geo/appliquer-liste-dosts.py` applique ses corrections au référentiel (211 districts, 1 922 aires, codes conservés) et porte la commune et la classification de chaque aire (colonnes `commune` et `classification` de `localites`, migration `ClassificationAires`). Import : commune de l'aire reprise pour les agents sans commune, aire déplacée reconnue avec avertissement. v5 corrigée : 35 342 agents rattachés (+802), 327 aires et 1 district à confirmer (`donnees-test/aires-et-districts-a-confirmer-DOSTS.xlsx`). `seed:geo` rejoué sur la base de développement. Reste : exploiter la classification dans l'analytique
- **Réponse de la DOSTS au tableau des aires à confirmer (29/10)** : `tools/geo/appliquer-retour-dosts.py` ajoute 317 aires et 3 districts (Mokong, Gawar, Niete) au référentiel (214 districts, 2 239 aires). v5 corrigée : 40 579 agents rattachés sur 40 724 (99,6 %), 17 aires restantes (145 agents), commune pour 93 %. Classification manquante pour les aires nouvelles (1 sur 317), communes « à préciser » laissées vides. `seed:geo` rejoué sur la base de développement
- **Réponse de la DOSTS, 2e version (29/10)** : les 15 lignes restantes sont remplies (propositions d'après la note de service, à confirmer). `appliquer-retour-dosts.py` ignore une réponse qui colle deux aires (« Bonis / Nkolbikon ») et reconnaît « Makary » = district Makari ; 12 aires ajoutées (2 251). `ALIAS_AIRES` dans `import-ascp.geo.ts` lit six écritures (Ndjole 2 → Djole, Ndele → Ndelle, Zamay Publique → Zamay Public, Guinadji Founangueo → Guinadji, Nyasoso → Nyassosso, Domayo Kaigama → 1). v5 corrigée : **40 703 agents rattachés sur 40 724 (99,95 %)**, 2 aires restantes (21 agents : Bonis-Nkolbikon, Ouesso). 65 tests passent, `seed:geo` rejoué
- **Import de la base v5 corrigée (29/10)** : `TRUNCATE ascp` puis import non validé de `base ASC nettoyees format import v5 corrigee.xlsx` (simulation d'abord : 40 723 créées, 1 rejetée « Nom absent » ligne 32481). 40 723 fiches en base, 0 validée, toutes en brouillon. Classification estimée des 321 aires non classées (`tools/geo/estimer-classification.py`, fiabilité haute/moyenne/faible, `donnees-test/classification-estimee-aires.xlsx` à faire valider par la DOSTS). 47 captures régénérées dans `captures-rapport/` (anciennes conservées dans `captures-rapport-donnees-v1-2026-10-19/`). Libellés : numéros retirés de la barre horizontale des cartes, cible 80 % écrite « SND30 »
- **SIG-ASC du Dr Wasnyo, vérifié** : effectifs de l'API identiques au registre au niveau région ; 85,3 % des fiches rattachées aux aires et départements (aires inconnues du référentiel) ; accès, liste fermée des fichiers et page sans erreur

### Parité serveur / local (2026-10-03)
- Constat : le code déployé sur le VPS était à jour, **pas les données** — les seeds ne tournaient qu'à la demande, donc anciens rôles et permissions, pas d'arrondissements. Autre cause côté navigateur : le Service Worker conserve l'ancienne version jusqu'à ce que l'utilisateur accepte le bandeau de mise à jour
- Correctif : `npm run seed:catalogue` (rôles, permissions, menu, référentiels de saisie, géographie, **sans créer de compte**) lancé à chaque déploiement après la vérification que l'API répond, mais qui **ne rejoue que si le catalogue a changé** (empreinte des sources mémorisée dans `catalogue_applique` ; `--force` pour rejouer). Il ne touche jamais fiches, comptes, demandes ni audit ; quand il rejoue, il remet à la valeur du code les libellés et permissions des rôles du catalogue, les noms/parents des localités du fichier, et supprime les entrées de menu hors catalogue. Le seed complet avec comptes de démonstration reste une option manuelle

### Retours de la réunion du 02/10/2026 — traités
- Connexion : titre « Liste Maîtresse des agents de santé communautaire », bannière CHAI retirée, chiffres **dynamiques** (`GET /public/stats`, deux compteurs agrégés, cache 1 min — l'ancien « 31 887 ASC » et « 10 Régions » étaient écrits en dur), logos remplacés (santé communautaire, armoiries MINSANTE, CSU/MINSANTE) sans cadre
- Thème : couleur principale = jaune de la main du bas du logo santé communautaire (`#eeab14`), texte foncé dessus (le blanc passait sous le seuil de contraste AA) ; barre latérale et panneau de connexion en crème pour poser les logos directement ; tokens dans `frontend/src/theme/brand.ts`
- « ASCp » → « ASC » dans l'interface française (barre latérale, tableau de bord, listes, formulaires) ; « ASCp » reste le nom de la **catégorie**
- Référentiel géographique : **360 arrondissements** ajoutés au seed (fichier de limites fourni par le client, rattachés aux 58 départements ; 3 variantes d'orthographe — Kadeï, Wouril, Kupé Manenguba — rapprochées à la main) + fond de carte arrondissement pour l'analytique. Districts, aires de santé et quartiers restent à charger depuis la MFL (S16)
- Pyramide des profils du manuel de gouvernance : voir `docs/pyramide-profils-manuel-gouvernance.md` (7 rôles, matrice verrouillée par test, **chaîne de validation à trois étapes, relances et circuit de demande de comptes non construits**)
- Non traités : carte des aires de santé (polygones à obtenir de Dr Wasnyo), formulaire modifiable par le Secrétariat technique (POS-04)

### Chaîne de validation à trois étapes (2026-10-03)
- Réponse DOSTS : enregistrement au district → confirmation à la région → validation à la DOSTS, **obligatoire pour chaque fiche**
- `statutValidation` (BROUILLON, SOUMISE, ENREGISTREE, CONFIRMEE, VALIDEE, A_CORRIGER) + `motifRejet` ; `valide` reste le drapeau « validée à la DOSTS » (vrai seulement à VALIDEE). Migration `ChaineValidation` : les fiches déjà validées passent à VALIDEE, les autres à BROUILLON
- Permissions `ASCP_SUBMIT` (contributeur, district), `ASCP_REGISTER` (district), `ASCP_CONFIRM` (région), `ASCP_VALIDATE` (DOSTS seule) ; périmètre géographique à chaque étape ; aucune étape sautée, même par l'administrateur national ; rejet avec motif obligatoire ; fiche verrouillée pour son auteur pendant l'examen
- Routes `PATCH /ascp/:id/{soumettre,enregistrer,confirmer,valider,rejeter}` ; `GET /ascp/stats` expose `enAttenteDistrict/Region/Dosts` et `aCorriger` ; filtre de liste `statutValidation` (en ligne et hors ligne)
- Interface : frise des étapes et boutons selon le droit et l'état sur la fiche, fenêtre de rejet avec motif, étiquettes de statut dans la liste et le tableau de bord
- Vérifié contre l'API avec de vrais comptes bornés et dans le navigateur ; 15 tests de workflow + 8 de matrice côté serveur, 5 côté client
- ⚠️ **Reconnexion nécessaire** : les permissions sont lues à la connexion ; une session ouverte avant ce changement ne montre pas les nouveaux boutons
- Reste : relances automatiques (POS-01, 10 jours ouvrables) et notifications — canal à choisir ; rejet vers l'étape précédente ou vers l'auteur (choix actuel : l'auteur)

### Districts et aires de santé depuis le shapefile de la DOSTS (2026-10-05)
- Shapefile `AIRE_SANTE_2024` reçu (1 922 aires, 205 districts, WGS 84). Non versionné (66 Mo) ; converti par `tools/geo/convertir-aires-sante.py` (pyshp + shapely)
- `backend/src/database/data/districts-aires-sante.csv` (205 districts rattachés à leur région, 1 922 aires rattachées à leur district), chargé par `npm run seed:geo` avec le CSV existant ; rejouable (rapprochement par `codeSource`)
- Le CSV est dans l'empreinte de `seed:catalogue` : **le prochain déploiement le charge tout seul sur le serveur de test**
- Fonds de carte `frontend/public/geo/districts.geojson` (0,25 Mo) et `aires-sante.geojson` (1,2 Mo), chargés à la demande ; la carte de l'analytique couvre désormais les cinq niveaux
- Codes non uniques dans la source (8 districts, 14 aires) : clés complétées du nom ; questions 33 à 35 du rapport
- Garde-fou : `referentiel-csv.spec.ts` (codes uniques, parents de type admis, effectifs)
- Reste : statistiques par aire (les fiches doivent être rattachées à une aire), rapprochement MFL (S16), polygones des quartiers

### Import en masse des agents (2026-10-08)
- Page « Import des agents » (`/import-agents`) et `POST /ascp/import` (permission `ASCP_IMPORT`, donnée au seul Gestionnaire national) : fichiers .csv et .xlsx, 60 000 lignes au plus, colonnes reconnues par leur intitulé (accents, casse et ponctuation ignorés), gabarit téléchargeable
- **Rejouable** : une ligne retrouve sa fiche par `referenceExterne` (nouvelle colonne, unique), puis identifiant national, puis CNI. Modes `UPSERT`, `CREATION`, `MISE_A_JOUR`. Une fiche déjà conforme n'est pas réécrite (« déjà conforme ») : rejouer 3 000 lignes identiques prend 1 s
- **Sans contournement** : chaque fiche passe par `AscpService.create` / `update` (identifiant unique, contrôle CNI, audit, périmètre). Les fiches importées sont des brouillons ; une fiche validée, fusionnée ou en cours d'examen n'est jamais modifiée (signalée)
- Simulation par défaut (rien n'est écrit), traitement en arrière-plan avec suivi d'avancement (`imports_ascp`), rapport des anomalies téléchargeable en CSV. Un seul import à la fois ; un lot interrompu par un redémarrage est marqué en échec
- Géographie : la région est obligatoire ; district et aire se déduisent l'un de l'autre ; un lieu inconnu plus bas est conservé avec un avertissement
- Mesuré : création ≈ 140 lignes/s, soit ≈ 4 min pour 31 887 agents ; migration `ImportAscp`, dépendance `exceljs`
- Tests : 31 tests (colonnes, valeurs, lecture CSV/Excel, géographie, écarts) + garde-fou de permission ; vérifié contre l'API et dans le navigateur
- Décisions DOSTS du 08/10 : agents importés **validés** (option « marquer validées » : droit de validation finale, audit VALIDATION ; test en brouillons, fichier final validé), import réservé à l'administrateur, tolérance sur les lieux inconnus conservée. Clé de secours nom + prénom + date de naissance ajoutée (plusieurs candidats → rejet) ; à demander à la DOSTS : un matricule par agent
- Fichiers d'essai : `tools/import/generer-fichiers-test.py` (31 887 agents, anomalies volontaires, version finale, cp1252)
- Reste : sections contrat et formations selon le fichier reçu, export des rejets en Excel, import borné au périmètre pour les rôles territoriaux

### Formulaire modifiable (2026-10-08)
- Écran « Formulaire de la fiche » (`/admin/formulaire`, permission `FORMULAIRE_MANAGE`, Gestionnaire national seul) : ajouter, modifier, désactiver, réordonner des champs ; 7 types ; listes de valeurs ; obligatoire ; unique ; condition d'affichage ; « destiné au reporting » ; libellés fr/en ; historique de toutes les versions
- Valeurs dans `ascp.champsPersonnalises` (JSON) et `ascp.versionFormulaire` ; tables `champs_formulaire` et `formulaire_versions` ; migration `FormulaireModifiable`
- Le serveur valide tout (type, liste, obligatoire à la création, unicité, condition ; un champ masqué est effacé) ; un champ n'est jamais supprimé, ses données non plus ; une valeur de liste en usage ne se retire pas ; état en mémoire avec expiration de 30 s
- Fiche validée : champs personnalisés appliqués directement, avec audit (question 40) ; l'import n'est pas bloqué par un champ obligatoire
- Saisie et fiche détaillée : bloc « Informations complémentaires » à chaque écran ; erreurs du serveur remontées sur le champ ; copie locale de la définition pour le hors ligne
- Reporting : `GET /ascp/analytics/champs` et section du tableau de bord (répartitions, statistiques des nombres), dans le périmètre et avec les filtres géographiques
- Tests : 17 (règles de validation) + 7 (miroir client) + garde-fou de permission ; vérifié contre l'API (champs, conditions, unicité, fiche validée, désactivation, versions) et dans le navigateur
- Pages à la largeur de l'écran (import, rôles, référentiel, audit) ; formulaire de fiche à 1200 px ; préfixe d'identifiant ASC
- **Champs de base réglables** (onglet « Champs de base ») : libellé fr/en, aide, obligatoire (à la création), masquage, liste de valeurs à la place d'un texte libre, valeur « à préciser » ; 36 réglables, 3 protégés (nom, prénom, statut) ; table `champs_base_config`, migration `ChampsBase`, réglages inclus dans chaque version ; contrôle serveur (obligatoire, valeur de liste, précision ; une ancienne saisie libre inchangée reste acceptée)
- **Liste des 18 organisations contractuelles** posée par `npm run seed` sur « Organisation signataire » (jamais réécrasée), « Autres (à préciser) » exige une précision (`ascp_contrats.organisationAutrePrecision`) ; la fiche détaillée l'affiche en toutes lettres
- **Conditions sur un champ d'origine** : un champ ajouté peut ne s'afficher que selon le type de contrat, le sexe, le statut, l'organisation, etc. (9 champs d'origine commandent un affichage) ; le serveur évalue la condition sur la valeur envoyée, à défaut celle de la fiche, et efface la valeur d'un champ devenu masqué même quand seul le champ d'origine change
- Reste : droits par profil, libellés réglés sur la fiche détaillée, colonnes d'import, export croisé

### Mise en service sur le serveur de test (2026-10-08)
- **Constat** : le serveur tourne en `NODE_ENV=development`, donc `synchronize` crée et met à jour le schéma au démarrage de l'API (tables `imports_ascp`, `champs_formulaire`, `champs_base_config`, `formulaire_versions` ; colonnes `ascp.referenceExterne`, `champsPersonnalises`, `versionFormulaire`, `ascp_contrats.organisationAutrePrecision`). Les fichiers de migration ne sont **pas** exécutés
- **Ce que `synchronize` ne fait pas** : les reprises de données. Elles sont rejouées par `seed.ts` (donc par `seed:catalogue` à chaque changement du catalogue), de façon idempotente : fiches validées avant la chaîne passées à VALIDEE, identifiants `ASCP-` passés en `ASC-`. Sans effet tant que la table des fiches n'existe pas
- **Empreinte du catalogue** : elle couvre `seed.ts`, `seed-localites.ts`, les deux CSV géographiques, la liste des organisations et la matrice des droits ; tout changement relance le chargement au déploiement suivant
- **Vérifié sur une base vierge** (base d'essai créée puis supprimée) : démarrage de l'API → schéma complet ; `seed:catalogue` → 25 droits dont `ASCP_IMPORT` et `FORMULAIRE_MANAGE` donnés au Gestionnaire national, entrées de menu « Import des agents » et « Formulaire de la fiche », 10 régions, 58 départements, 360 arrondissements, 205 districts, 1 922 aires, liste de 18 organisations ; `npm ci` accepte le fichier de dépendances (exceljs ajouté)
- **Reconnexion** nécessaire après le déploiement pour voir les nouveaux droits
- **T5 toujours ouvert** : les migrations `ChaineValidation`, `ImportAscp`, `PrefixeCodeAsc`, `FormulaireModifiable` et `ChampsBase` décrivent les évolutions mais n'ont jamais été rejouées sur une base vierge, la chaîne s'arrêtant dès `CreateAuditTables`

### Réunion du 09/10/2026 (2026-10-11)
- **Menu** : « Formulaire de la fiche » devient **« Outil de collecte »** (catalogue des menus, libellés fr/en, titre de la page)
- **Logos** : les deux logos de gauche sont **inversés** sur toutes les pages (armoiries MINSANTE en haut, mains « santé communautaire » en bas) : connexion, changement de mot de passe, bandeau de l'application
- **Communes** : nouveau niveau du référentiel, **adossé à un arrondissement ou, à défaut, à un département** (jamais à une région). Colonne `adresse_commune` sur la fiche, colonne « Commune » à l'import, liste en cascade dans la saisie, ligne sur la fiche détaillée. Le référentiel est vide : il faut la **liste officielle des communes** et la règle de rattachement. Filtres et tableaux de bord par commune : reportés à l'arrivée de cette liste
- **Districts de santé** : correctif de la cascade (ils dépendent de la région, comme dans le shapefile de la DOSTS, et non d'un département)
- **Page de connexion** : audit fr/en. Sous-titre français qui était en anglais, sigle **LMASC** en français (CHWML en anglais), messages d'erreur homogènes (e-mail requis / invalide, mot de passe requis), séparateur des milliers selon la langue, langue du document (`<html lang>`) et titre de l'onglet suivant la langue
- **Chef d'aire et chef de district** : le chef d'aire est l'autorité habilitée à enregistrer un ASC ; en son absence, le chef de district y est autorisé (déjà le cas : droits de création et de modification du profil district, voir `docs/pyramide-profils-manuel-gouvernance.md`, note ¹). Aucun mécanisme technique d'« indisponibilité » : le droit du district est permanent
- **Compte rendu officiel de la réunion du 09/10/2026 (reçu le 11/10)** : il ajoute des points absents du résumé de départ : (a) une **photo d'ASC en activité** (celle du document du forum, recadrée) à gauche de la page d'accueil, dans l'espace vide ; (b) le **logo du MINSANTE en haut de toutes les pages** ; (c) la base à charger compte **environ 44 000 enregistrements** (et non 31 887), à nettoyer par la DOSTS (semaine du 12/10) en restant prudent sur les homonymes, puis à charger ; (d) la création des accès revient au **chef d'aire**, les documents du projet sont à harmoniser (aujourd'hui seuls l'administrateur et le gestionnaire national créent les comptes) ; (e) vérifier le fonctionnement **sur tablette et hors connexion** avant l'atelier d'implantation ; (f) présenter désormais la plateforme **du niveau d'accès le plus bas au plus élevé** ; (g) privilégier l'**ajout** de champs plutôt que la modification de champs existants (compromet la comparabilité) ; (h) rapport : chaque indicateur avec sa capture et un commentaire, un simple PDF n'est pas retenu ; (i) module géospatial : section dédiée de la LMASC, passerelle API, charte harmonisée, accès réservé aux utilisateurs connectés
- **À faire côté équipe** : images des graphiques et indicateurs du tableau de bord pour le rapport préliminaire, **avant le mercredi 21/10/2026** ; réunion en ligne du **21/10/2026** pour consolider ce rapport ; concertation avec Dr Yves Wasnyo pour intégrer son WebGIS (accès réservé aux utilisateurs de la LMASC)

### Mise à jour du SIG-ASC du Dr Wasnyo (2026-10-29)
Nouvelle livraison `SIG_ASC_DOSTS (2).zip` (45 Mo), comparée à celle du 18/10 : détail dans `docs/integration-webgis-wasnyo.md` (section « Mise à jour du 29/10/2026 »).
- **Ce qui change chez lui** : (a) nouvelle catégorie **« Autre »** (`EFF_OTH_A`) : 8 cartes d'effectifs au lieu de 7, planche d'export 2×4, colonne CSV ; (b) **bandeau et filigrane « données factices » supprimés** (ses couches portent désormais des effectifs apparemment tirés d'une base ASC, 34 996 actifs, qu'on ne reprend pas : le LMASC les calcule depuis son registre) ; (c) **numéros « 1., 2a., 2b., 3a., 3b. » retirés** de tous les libellés (comme dans la barre horizontale retouchée par nous) ; (d) textes traduits déplacés dans `data/translations.ts` ; (e) couleur d'interface passée à l'orange/jaune (non reprise : charte verte du LMASC) ; (f) couches : aires de santé à **classification Rural / Semi-Urbain / Urbain** (concorde à 99,8 % avec notre référentiel), **nouvelle population** (`popTotal`, 30,2 M ; l'ancienne passe en `popTot_2020`, 26,1 M ; source et année à confirmer, les districts portent aussi `Pop_2026`, 31,9 M), AccessMod au seuil de **60 minutes** (`popTravelTime_60`, `popCoveredPercent_60`), nouveaux champs `NB_AIRES_COUVERTES`, `TAUX_COUVERTURE`, `NB_DISTRICTS`, `match_quality`.
- **Intégré** : catégorie « Autre » de bout en bout (API : distributeurs communautaires, mentors TB, papas champions et « Autre » du registre ; cartes, panneau latéral, exports PNG et CSV) ; suppression du bandeau et du filigrane ; numéros retirés partout ; `translations.ts` ; nouvelles couches et fichiers AccessMod via `tools/geo/preparer-couches-sig.mjs` (relancé, **tous les champs d'effectifs et dérivés retirés**, contrôle intégré à l'outil et test `couches.spec.ts`). Retouches conservées : pas de numéros dans la barre horizontale, « Cible SND30 » / « SND30 target », vert LMASC.
- **Non intégré / à décider** : contenu de la catégorie « Autre » (à faire valider par la DOSTS) ; taux de couverture par aires `TAUX_COUVERTURE` (non utilisé par son interface) ; règle de couverture différenciée rural / urbain via sa classification ; les couches restent celles de 2024 (1 922 aires, 211 districts) alors que le référentiel en compte 2 251 et 214 : **nouvelles couches à demander**.
- **Vérifié** : `tsc -b`, `vite build`, `oxlint` (aucune erreur), `jest src/geospatial` (17 tests). **Rendu navigateur non vérifié** : la page demande une connexion et l'API en cours d'exécution n'a pas encore ce code (conteneurs non redémarrés pendant l'import).

### Base ASC validée par les programmes (2026-11-13)
Fichier `Base ASC validee par les programmes 2026-11-12.xlsx` : **38 228 agents**, adopté à la place de la v5 (40 723). Extraction de la plateforme complétée par les programmes (PNLP, CNLS, PNLT).
- **Contenu** : 33 526 fiches de la collecte (toutes retrouvées par leur `instanceID` dans la base) + **4 702 nouvelles fiches issues des listes des programmes** (PNLP 2 411, CNLS 1 682, PNLT 609 ; sans code ASC, sans `instanceID`, souvent sans CNI ni téléphone). **7 197 fiches de la v5 en sont absentes** (6 757 ASCp, 196 APS, 125 ACCRA…, surtout Littoral 1 863, Centre 1 179, Ouest 933). Colonnes en plus : origine de la fiche, programmes désignant l'agent, références dans les listes, catégorie à la collecte.
- **Pas de sections détaillées** : le fichier n'a que 45 colonnes (pas de modules suivis, équipements, intrants, activités, difficultés). Un chargement à blanc aurait vidé les indicateurs de formation, d'équipement et d'activités ; on a donc **mis à jour en place** (mode « Créer ou mettre à jour ») pour garder les sections des 33 526 fiches communes ; les 4 702 nouvelles n'en ont pas.
- **Conversion** : `tools/import/convertir-base-programmes.py` (intitulés d'extraction → intitulés de l'import, GPS en une colonne, t/f → oui/non, colonnes de suivi et commune écartées). Simulation : 0 rejet, 4 702 créées, 33 513 mises à jour, 13 déjà conformes, 719 avertissements (aires ou districts des listes absents du référentiel, arrondissements non reconnus, 89 montants illisibles).
- **Import réel (13/11/2026, fiches non validées)** : 4 702 créées, 33 513 mises à jour. Puis **suppression des 7 197 fiches absentes** (clés `referenceExterne` du lot, contrôle du nombre avant suppression, transaction). Base : 38 228 fiches, toutes au statut brouillon, 36 268 actifs et 1 960 inactifs, GPS du lieu de travail 19 503, 306 sans catégorie, 1 100 sans aire de santé.
- **Sauvegarde avant opération** : `donnees-test/sauvegarde-base-avant-base-programmes-2026-11-13.dump` (pg_dump, ignoré par git) ; v5 toujours dans `donnees-test/`.
- **À confirmer avec la DOSTS / les programmes** : que les 7 197 fiches retirées l'ont bien été voulu (aucune colonne ne dit pourquoi) ; l'effet sur « ASC polyvalents » (ASCp 14 247 → 11 113) ; les fiches des listes sans CNI ni téléphone (risque de doublon avec des fiches de la collecte).

### Livrables du développement et corrections de l'application (2026-11-20)
Préparation des livrables D4 (manuel de l'administrateur, première partie) et D8 (rapports de maintenance) du contrat, avec relecture critique indépendante à chaque étape (3 passes sur le manuel et le dispositif D8) ; les défauts trouvés dans l'application ont été corrigés.
- **Installation sur base vierge (T5 résolu)** : migration de référence `1700000000000-ReferenceInitiale` ; en production l'API rejoue les migrations au démarrage (`migrationsRun`). Vérifié : base vierge → migration → API en mode production → `seed:catalogue` → `seed:admin` → connexion. Pile de production `docker/docker-compose.production.yml` et cible `production` du Dockerfile (**la construction de l'image n'a pas pu être menée à son terme sur le poste de développement** : le registre npm y répond 403 à une dépendance ; elle est validée par l'étape « Image API (production) » de la CI).
- **Territoire obligatoire des rôles bornés** : l'API refuse l'affectation d'un rôle de région, de district ou d'aire sans territoire du bon type (sans territoire, l'accès était national) ; l'écran des utilisateurs propose le choix en cascade (`ChampPerimetre`). Vérifié dans l'interface : territoire exigé, compte créé avec son aire. Les comptes antérieurs sont à contrôler (requête du manuel, 6.3).
- **Sécurité** : mot de passe provisoire à changer dès la création de compte ; limiteur de tentatives de connexion (10 échecs par compte et 60 par adresse sur 15 minutes) ; `trust proxy` pour lire l'adresse du client ; documentation de l'API fermée en production (`SWAGGER_ENABLED`) ; durée de session configurable (`JWT_EXPIRY`, 8 h par défaut ; l'ancienne valeur `15m` du compose n'avait aucun effet) ; gardes d'écran par permission (un écran réservé s'affichait par son adresse même sans droit).
- **Pile serveur** : Redis retiré (inutilisé), contrôles de santé de l'API et du web, rotation des journaux, `CHWML_WEB_BIND` (port web non exposé derrière un mandataire TLS). Déploiement du serveur de test **conditionné** à un job de vérification (typage, tests, construction) ; job « migrations sur base vierge » devenu bloquant.
- **Exploitation** : `docker/scripts/` (`sauvegarder.sh`, `restaurer.sh`, `sonde.sh`) testés (restauration réelle vérifiée : 38 228 agents), `seed:admin` (premier administrateur, réinitialisation sans ajout de rôle), `tools/livrables/` (générateurs Word : manuel, rapport mensuel et consolidé, rapport d'incident majeur, disponibilité depuis le journal de la sonde), environnement de démonstration à agents fictifs (`tools/livrables/demo/`).
- **Reste ouvert (annexe C du manuel)** : photos servies sans contrôle d'accès, écran de synchronisation MFL, audit des connexions et des référentiels, `FORMULAIRE_MANAGE` accordée au gestionnaire national (décision du 07/10 à trancher), changement du mot de passe provisoire appliqué par l'interface seulement, version anglaise des livrables, guide utilisateur, procédures et modules de formation.

### Écarts du manuel de gouvernance comblés (2026-11-21)
Revue critique indépendante faite le 2026-11-22 : corrigés le calcul des délais d'un incident transmis, la règle « dernière ligne fait foi », la séparation des rôles, le rattrapage des comptes existants, la migration rejouable, l'atomicité des transitions et de la création de compte avec dérogation, l'accessibilité du bandeau. Limites assumées, au manuel de l'administrateur (annexe C, points 13 à 16).
Quatre règles du manuel que la plateforme ne portait pas (relevées dans la partie 4 du manuel de procédures) sont maintenant dans l'application, avec tests et migrations (le contrôle « schéma = entités » de la CI reste propre : 7 lignes `DROP INDEX` attendues sur `ascp`).
- **POS-05, comptes inactifs** : `users.derniereConnexion` (migration `DerniereConnexion`), mémorisée à chaque connexion réussie ; `inactif` calculé côté API (`users/compte-inactif.ts`, 90 jours, un compte jamais connecté compte depuis sa création) ; colonne « Dernière connexion », étiquette rouge et filtre dans l'écran Utilisateurs. Chaque connexion n'est toujours pas tracée au journal d'audit.
- **POS-01, fiches en retard** : `ascp.statutDepuis` (migration `StatutDepuis`, repli sur `updatedAt` pour les fiches existantes), posée à chaque transition ; `ascp/delai-traitement.ts` (10 jours ouvrables, lundi–vendredi, fériés non déduits) ; indicateur `enRetard` dans `GET /ascp/stats`, filtre `enRetard=true` du registre, bandeau cliquable sur le tableau de bord. Pas de courriel de relance.
- **POS-07, journal de formation** : table `formations_utilisateurs` (en ajout seul), écran `/admin/formations`, permissions `FORMATION_READ` / `FORMATION_MANAGE` (écriture : gestionnaire national et point focal régional ; lecture : administrateur système, qui crée les comptes sans pouvoir attester une formation, et CIS) ; la ligne la plus récente de la personne fait foi. `POST /users` refuse la création sans formation validée pour l'adresse saisie ; une **dérogation motivée** (15 caractères au moins) lève l'obstacle et s'inscrit au journal. **À faire valider par la DOSTS** : le manuel ne prévoit pas de dérogation.
- **POS-08, journal des incidents** : table `incidents` (référence INC-AAAA-NNNN), écran `/admin/incidents`, permissions `INCIDENT_READ` / `INCIDENT_MANAGE` ; accusé de réception + classement critique/standard, transmission au fournisseur, résolution, examen trimestriel ; échéances et retards calculés (`incidents/incident.delais.ts` : 72 h pour l'accusé ; 72 h pour un critique, résolu ou transmis ; 5 jours pour un standard, résolu seulement ; en heures et jours calendaires comme le rapport D8) ; transitions atomiques ; la date de réception du signalement est saisie et ne peut pas être future. `GET /gouvernance/incidents/maintenance?du=&au=` produit le champ `tickets` du rapport mensuel. Canal de signalement : variable `ASSISTANCE_CANAL` (à fixer avec le MINSANTE).
- **Catalogue** : 4 permissions et 2 entrées de menu ajoutées ; à rejouer sur chaque environnement (`npm run seed:catalogue`, fait par le déploiement du serveur de test).

### Sécurité, compléments et test de charge (2026-12-02)
- **Sécurité** : photos servies par l'API avec droits et périmètre (plus de `/uploads/` public) ; mot de passe provisoire exigé par l'API (403 `MOT_DE_PASSE_A_CHANGER`) ; journal d'audit étendu (connexions réussies et échouées, référentiels, outil de collecte, régime des attributs) ; copie locale hors ligne chiffrée (AES-GCM, clé protégée par le mot de passe, redemandé après un rechargement) ; adresses e-mail normalisées en minuscules.
- **Double authentification** : squelette seulement (`auth/second-facteur.ts`, désactivé) ; solution à choisir avant de l'activer.
- **Compléments** : filtre par commune dans le registre ; export Excel des indicateurs ; reclassement d'un incident (motif conservé) ; alertes par courriel du journal des incidents (`SMTP_URL`, `ALERTES_INCIDENTS`, `ALERTES_DE`) ; tests du frontend dans la CI.
- **Performance** (`tools/charge/README.md`) : cache court (60 s) des indicateurs, du total de la liste et des filtres ; index de la liste par défaut et de la recherche par code (migration `IndexListeRegistre`) ; pool de connexions à 20 (`DB_POOL_MAX`). Débit de 9 à 60-80 requêtes/s. **L'engagement de 2 s à 500 utilisateurs n'est pas tenu** sur le poste de test ; pistes dans le README.
- **Local** : le conteneur `chwml_api` de développement n'a pas `nodemailer` dans son volume `node_modules` : reconstruire l'image ou `npm install` dans le conteneur.

## À faire — Backlog priorisé

### S12.1 — Paramétrage du régime de gouvernance ✅
- Entité `ParametreGouvernance` : `(entiteType, attribut) → DIRECT | APPROBATION | INTERDIT`, table d'exceptions (un attribut absent suit le régime par défaut `APPROBATION`)
- `GouvernanceParametresService.modeDe()` avec cache mémoire invalidé à l'écriture ; consommé par `DemandesModificationService.resoudreColonne()` **et** `AscpService.update()` / `changerStatut()` — une seule règle pour tous les chemins
- **Garde-fou** : `valide`, `codeAscp`, `id`, `creeParId`, `valideParId` et les horodatages sont verrouillés en dur. Le paramétrage ne peut que durcir la règle, jamais l'assouplir — sinon un administrateur passerait `valide` en `APPROBATION` et validerait des fiches sans `ASCP_VALIDATE`
- `PATCH /ascp/:id/statut` ne contourne plus le workflow : il consulte le même paramètre que `PATCH /ascp/:id`
- Un PATCH mixte applique immédiatement les attributs en `DIRECT` et soumet les autres ; la réponse porte `attributsAppliques` en plus de `demandes`
- `GET/PUT/DELETE /gouvernance/parametres` sous `ROLE_MANAGE` + écran `/admin/gouvernance`

### S13 — Internationalisation (i18n) fr/en ✅
- Frontend : `react-i18next` + `i18next-browser-languagedetector` (langue persistée dans `localStorage`, clé `chwml_lang`) ; locale AntD (`fr_FR`/`en_US`) commutée dynamiquement dans `App.tsx`
- Ressources organisées par domaine (`common`, `layout`, `auth`, `dashboard`, `ascp`, `users`, `roles`, `demandes`, `gouvernance`, `localites`, `audit`) plutôt qu'un fichier unique — toutes les pages et composants partagés sont couverts
- `LanguageSwitcher` dans le header (`AppLayout.tsx`) ; le libellé du menu (servi en français par `GET /acces/menu`) est traduit côté client par code de menu, avec repli sur le libellé serveur pour un code non encore traduit
- Backend : `nestjs-i18n`, résolution de langue par `?lang=`, en-tête `X-Lang` (envoyé automatiquement par `lib/api.ts`), ou `Accept-Language`, repli français — voir `backend/src/i18n/`
- Toutes les exceptions métier (`NotFoundException`/`BadRequestException`/`ConflictException`/`ForbiddenException`) des modules acces, users, ascp, geographie, gouvernance et auth localisées via `I18nService.t()`
- Messages de validation `class-validator` localisés via `i18nValidationMessage()` sur l'essentiel des DTO (dictionnaire générique partagé `backend/src/i18n/*/validation.json`)
- ⚠️ **Réserve** : la page de connexion (avant authentification) n'a pas de sélecteur de langue — seul le header de l'app authentifiée en a un, conformément au périmètre du sprint. Quelques décorateurs de validation sans clé générique correspondante (ex. `@ValidateNested`) gardent le message par défaut de `class-validator` (anglais)

### CI/CD ✅
- `.github/workflows/ci.yml` — typage, lint, build et images Docker pour les deux applications, sur PR et sur push (`main`, `dev`, `feature/**`). Aucun secret requis
- Un job **migrations sur base vierge** en `continue-on-error` : il échoue sciemment tant que la migration de référence n'existe pas (T5), pour que le sujet reste visible à chaque exécution
- `.github/workflows/deploy.yml` — déclenchement manuel, SSH par clé, vérification que l'API répond avant de déclarer la mise en ligne. **En attente des secrets** `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY` (création réservée aux administrateurs du dépôt)
- Note : la branche `pipeline-ci` porte ce nom mais ne contient aucun workflow — ses commits sont ceux de S13, déjà fusionnés dans `main`

### Reliquats S9–S12 (correctifs de suivi) — soldés le 2026-09-14 sauf la baseline
- ~~Périmètre géographique sur l'approbation des demandes~~ ✅ `DemandesModificationService.verifierPerimetreGeographique()` : une affectation sans `perimetreLocaliteId` (ADMIN_NATIONAL, UNITE_SIS_AUDIT...) vaut périmètre national ; sinon comparaison du `cheminHierarchique` de la cible (résidence ASCp / localité / FOSA) avec celui du périmètre de chaque affectation active de l'examinateur. Cible sans localisation connue → refusé par défaut (`gouvernance.perimetreCibleInconnue`).
- ~~Champ 61 (profil des superviseurs) absent du formulaire~~ ✅ ajouté à l'étape Suivi & financement
- ~~Champs 19-20 (catégories d'ASC) limitées à la création~~ ✅ éditables aussi en modification
- ~~Champs 23-26 non persistés individuellement~~ ✅ dénormalisés sur `Adresse` (`departement`, `district`, `arrondissement`, `aireSante` — libellés, même principe que `region` déjà en place), envoyés par le frontend depuis les `noms` de la cascade géographique
- ~~Champ 36 (profession) texte libre~~ ✅ `AutoComplete` avec liste de départ + saisie libre — **la vraie nomenclature INS n'existe pas dans ce dépôt**, à remplacer quand CHAI/DOSTS la fournira (ne pas confondre la liste actuelle avec une nomenclature officielle) ; ~~champ 39 (compétences informatiques) non conforme~~ ✅ corrigé aux 2 valeurs exactes du CdC
- ~~Pas de réactivation d'une localité/structure désactivée~~ ✅ `PATCH /geographie/localites/:id/reactiver` et `/geographie/structures/:id/reactiver` + bouton dans `LocalitesAdminPage.tsx`
- ~~`codeSource` sans contrainte d'unicité~~ ✅ index unique + migration `UniciteCodeSourceLocalites`
- **Migration de référence (baseline) — toujours ouvert, volontairement non traité en aveugle.** Cause identifiée avec certitude : `app.module.ts` a `synchronize: NODE_ENV !== 'production'`, donc tout le schéma de dev a toujours été auto-généré depuis les entités, jamais rejoué depuis les migrations. Les 6 migrations existantes ne couvrent que des ajustements ponctuels (extensions, séquences, tables d'audit/workflow/dédoublonnage) — aucune ne crée les tables de base (`users`, `roles`, `ascp`, `localites`...). Rejouer la chaîne sur une base vierge échouera dès `CreateAuditTables` (qui suppose `ascp` déjà là). Correction nécessaire : générer une migration baseline via `migration:generate` contre une base réellement vide, ce qui demande un accès Postgres en direct pour vérifier le résultat — pas fait à l'aveugle sans base pour éviter de livrer une migration cassée qui semblerait fonctionner.

### S14 — PWA offline (agents terrain) — socle livré, à valider sur appareils
- Service Worker Workbox (`vite-plugin-pwa`, mise à jour sur demande) + manifeste + icônes : l'application s'installe et démarre sans réseau. **Exige HTTPS hors localhost** : sur `http://<ip>:8080` le Service Worker ne s'enregistre pas (le reste de l'application fonctionne).
- Dexie.js (`src/offline/`) : copie locale des fiches d'une zone de travail, file d'attente des créations/modifications (photos comprises), référentiels en cache (géographie, modules, ressources, structures)
- Moteur de synchronisation dans l'application, sans Background Sync (absent de Safari et des WebView) : envoi de la file puis téléchargement incrémental de la zone, déclenché à la reconnexion, périodiquement et à la demande. Fonctionnera à l'identique dans l'APK.
- Création idempotente (`Ascp.clientRef`, migration `AscpClientRef`), modification avec contrôle de version (`baseUpdatedAt` → 409 `CONFLIT_VERSION`), fusion à 3 voies et écran de résolution champ par champ ; `GET /ascp/sync`, `GET /ascp/facettes`, `GET /health`
- Session : un jeton expiré ne perd pas la file ; copie locale purgée à la déconnexion ou au changement d'agent
- Page « Synchronisation » (zone, file, conflits), indicateur de connexion dans l'en-tête
- Mobile/tablette : liste en cartes, filtres en tiroir, navigation basse, menu replié sur tablette
- Tests : 50 (fusion, filtrage/tri local, moteur de synchronisation — `npm test` non câblé, `npx vitest run`)
- **Reste** : validation sur base réelle et sur appareils, chiffrement de la copie locale, durée de session (jeton 8 h sans renouvellement), périmètre des rôles côté serveur, APK (Capacitor : `VITE_API_URL` absolu, CORS)

### S15 — Interopérabilité FHIR / OpenHIM
- Exposition des ASCp au format HL7 FHIR R4 (`Practitioner` resource)
- Channel OpenHIM pour les systèmes DHIS2 / OpenMRS
- Mapping DTO → FHIR R4 Practitioner

### S16 — Intégration MFL & bootstrap du registre existant
- Nettoyage / dédoublonnage du jeu de données existant (~31 887 agents) avant import
- Import massif vers le registre ASCp (mapping champs sources → `CreateAscpDto` / entité `ASCp`)
- Synchronisation avec le Master Facility List (référentiel FOSA officiel MINSANTE) pour le rattachement géographique
- Dépend du référentiel géographique (S11)
- Rapport de migration (comptage, rejets, anomalies)

### S17 — Tableaux de bord analytiques (dashboards de pilotage) ✅ (16/16 indicateurs)
- Spécifications de reporting reçues le 2026-09-14 (16 indicateurs, voir `docs/gestion-projet/CHWML_Artefacts_PM.xlsx` onglet « Indicateurs Tableau de bord ») — les 6 marqués « à retenir » sont livrés : 1 nouveaux ASCp par période, 2 total ASCp, 3 proportion d'actifs par catégorie, 4 total par catégorie, 6 agents contractualisés, 11 besoin de renforcement par module
- Backend : endpoint unique `GET /ascp/analytics` (mêmes permissions que `/ascp/stats`), filtres géo (région/département/district/arrondissement/aire de santé), période, type de contrat, catégorie
- Frontend `/analytique` : `recharts` pour les indicateurs sans géographie (3, 4, 11) ; **vraie carte choroplèthe** (react-leaflet) pour 1, 2, 6 aux niveaux région et département — `frontend/public/geo/{regions,departements}.geojson`, dérivés de fichiers fournis par le client et simplifiés (département→région déduit par confinement spatial, cf. commit)
- District, arrondissement et aire de santé restent en barres (pas de fond de carte à ces niveaux dans les fichiers reçus)
- **Les 10 indicateurs restants sont livrés (2026-10-11)** : 5 sexe et âge ; 7 contrats arrivant à échéance dans moins de 90 jours ; 8 motivation financière ; 9 complétude des quatre variables clés (NUI, dernière supervision, GPS, année d'enrôlement) ; 10 formation complétée par module ; 12 équipements ; 13 intrants ; 14 supervision régulière ; 15 activités curatives par maladie ; 16 activités préventives par maladie. Même endpoint `GET /ascp/analytics` (service `IndicateursComplementairesService`), mêmes filtres et même périmètre géographique ; les proportions sont données avec leur effectif et leur total
- **Filtres** : région, département, district, arrondissement, **commune**, aire de santé (cascade repliable) ; période ; type de contrat ; catégorie ; **partenaire** (organisation contractuelle). Niveau d'affichage : région à aire de santé et commune. Pas de fond de carte au niveau commune : barres
- **Cartes par élément** : pour les indicateurs 10, 12, 13, 15 et 16, la carte porte sur un module, un équipement, un intrant ou une maladie choisi dans une liste (le plus couvert par défaut) ; les barres à côté montrent la proportion de chacun
- **Règles retenues faute de précision dans la spécification (à confirmer par la DOSTS)** : module « complété » = une validation existe pour l'agent ; supervision régulière = dernière supervision plus récente que le délai de sa fréquence (trimestrielle 3 mois, semestrielle 6, annuelle 12 ; trimestrielle si la fréquence n'est pas renseignée) ; « maladie » = libellé de l'activité saisie ; échéance de contrat = fin de contrat entre aujourd'hui et +90 jours ; équipements et intrants traceurs : tous sont affichés tant que les quatre de chaque famille ne sont pas choisis
- **Données de démonstration** : `tools/tableaux-de-bord/donnees-demo.sql` ajoute des lignes synthétiques (contrats, supervisions, formations, dotations, activités, GPS) aux fiches de test de la base de développement, sans rien supprimer ; `retirer-donnees-demo.sql` les retire. À ne pas lancer sur des données réelles
- **Captures pour le rapport** : `frontend/scripts/capturer-tableaux-de-bord.mjs` produit une image par carte et par graphique (dossier `captures-rapport/`, ignoré par git)
- Reste : export des indicateurs (cf. `ExportModal.tsx`) ; filtres de la liste des agents par commune ; carte à plusieurs niveaux sur les mêmes données

### S18 — Intégration DHIS2 / IASO-Superset / ISS
- Spécification des échanges avec DHIS2 (tracker/agrégats) et le Système d'Information Sanitaire (ISS)
- Connexion à IASO/Superset (même infrastructure d'hébergement MINSANTE que la plateforme CHWML)
- Channel OpenHIM dédié, en extension de S15
- Dépendance externe : accès et spécifications techniques à confirmer par CHAI

---

## Amendement CdC — questions ouvertes et décisions (2026-09-01)

Le cahier des charges (`docs/Cahier des Charges CHWML 20022026 - Annote.docx`)
porte 24 commentaires non résolus : 10 du relecteur CHAI/DOSTS (Aubin Javis
Kacyem Feudjo), 14 générés par une session IA antérieure (non client). Décisions
prises à date :

- **Volumétrie** : la cible pourrait atteindre 40 000 à 50 000 agents
  communautaires (pas seulement les ASCp) — à garder en tête pour le
  dimensionnement (§7 Évolutivité), pas de changement de code requis
  immédiatement.
- **MFA** : à mettre en place, prévu dans la suite des travaux (pas encore
  planifié sur un sprint précis).
- **Mode hors connexion** : confirmé via le PWA (S14, déjà backlogué).
- **`QUARTIER DU DOMICILE`** : demande de champ libre — déjà le cas
  (`<Input>` dans `AgentFormPage.tsx`), rien à faire.

Questions encore sans réponse (génération de l'ID unique ASCp, MUI terrain,
ARRONDISSEMENT/commune/MFL, année d'enrôlement, timing du recyclage, année des
activités, seuil de renforcement de capacités, déroulement terrain des
supervisions, liste des organisations contractuelles, logique conditionnelle
des champs contrat) restent ouvertes — à trancher avec CHAI ou en interne.

---

## Points techniques ouverts

| # | Sujet | Priorité | Description |
|---|-------|----------|-------------|
| T1 | ~~WSL IP fragile~~ ✅ | — | Résolu : `vite.config.ts` lit `VITE_API_PROXY_TARGET` (défaut `http://localhost:3000`) au lieu d'une IP codée en dur. |
| T5 | Migrations non rejouables | ~~Haute~~ **Résolu le 20/11/2026** | Migration de référence `1700000000000-ReferenceInitiale` (schéma complet généré contre une base vide, en remplacement des 17 anciennes migrations) : rejouée sur une base vierge, schéma identique à celui de développement (colonnes comparées) ; l'API en production la rejoue au démarrage (`NODE_ENV=production`), sans effet sur une base existante. Contrôle CI « Schéma = entités » (`schema:log`). |
| T6 | Port PostgreSQL | Basse | Le port hôte est surchargeable par `CHWML_DB_PORT` (`docker/docker-compose.yml`) : une autre instance peut occuper 5432, et CHWML exige PostGIS — elle ne peut pas se greffer sur n'importe quelle instance. En dev local : 5433. |
| T2 | Docker sans sudo | Basse | `sudo usermod -aG docker $USER && newgrp docker` dans WSL pour éviter sudo à chaque `docker restart`. |
| T3 | Reload API sans restart | **Moyenne** | Le container NestJS ne capte pas les changements depuis Windows (inotify). Envisager `ts-node-dev --watch` avec polling dans le Dockerfile dev. **Piège vécu le 25/09** : l'API a tourné une journée sur un ancien build sans que rien ne l'indique ; toujours `docker restart chwml_api` après une modification du backend. Ne jamais poser de dossier `.ts` hors de `src/` dans `backend/` (il déplace la racine de compilation et casse le chemin des traductions dans `dist`). |
| T4 | Tests S5 | Moyenne | E2E Playwright pour la gestion des utilisateurs (7 scénarios écrits mais non exécutés contre l'API réelle). |

---

*Dernière mise à jour : 2026-09-01*
