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

## À faire — Backlog priorisé

### S9 — Saisie complète multi-étapes
- Formulaire création en 5 étapes (sections I–V du cahier des charges §9)
- Enrichissement de `CreateAscpDto` avec tous les champs requis
- Upload de photo ASCp (Multer déjà en dépendance backend)

### S10 — Workflow DemandeModification
- Entité `DemandeModification` déjà définie (`gouvernance/entities/`)
- Toute modification d'une fiche validée crée une demande (statut PENDING)
- Approbation par POINT_FOCAL_REGIONAL ou EQUIPE_CADRE_DISTRICT selon le périmètre
- Notifications in-app (badge)

### S11 — Référentiel géographique (admin)
- CRUD localités (`Localite` : région → district → aire de santé → FOSA)
- Import CSV des localités officielles Cameroun
- Utilisé dans : périmètre des rôles (perimetreLocaliteId reporté depuis S5.1), localisation ASCp, filtres

### S12 — Journal d'audit
- Entité `AscpAuditLog` déjà présente (`ascp/entities/`)
- Backend : alimentation automatique sur CREATE / UPDATE / VALIDATE / REJECT
- Frontend : onglet "Historique" sur la fiche détail + page admin `/audit`

### S13 — Internationalisation (i18n) fr/en
- Rendre la plateforme bilingue français/anglais
- react-i18next côté frontend, messages d'erreur NestJS localisés
- Switcher de langue dans le header

### S14 — PWA offline (agents terrain)
- Service Worker Workbox pour mise en cache des pages
- Dexie.js (IndexedDB) pour file de synchronisation des fiches créées hors ligne
- Sync background au retour en ligne
- Page "Mode hors-ligne" avec indicateur de connexion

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

### S17 — Tableaux de bord analytiques (dashboards de pilotage)
- Vues agrégées par région / district / catégorie ASCp / statut
- Indicateurs attendus par CHAI/DOSTS (couverture, statut de validation, ancienneté des agents)
- Composants graphiques (recharts déjà en dépendance frontend)
- Réutilisation des filtres du datatable actif, export des indicateurs (cf. `ExportModal.tsx`)

### S18 — Intégration DHIS2 / IASO-Superset / ISS
- Spécification des échanges avec DHIS2 (tracker/agrégats) et le Système d'Information Sanitaire (ISS)
- Connexion à IASO/Superset (même infrastructure d'hébergement MINSANTE que la plateforme CHWML)
- Channel OpenHIM dédié, en extension de S15
- Dépendance externe : accès et spécifications techniques à confirmer par CHAI

---

## Points techniques ouverts

| # | Sujet | Priorité | Description |
|---|-------|----------|-------------|
| T1 | WSL IP fragile | Moyenne | `172.25.203.95` dans `vite.config.ts` change au redémarrage WSL. Utiliser `hostname -I` dans un script de démarrage ou passer par `host.docker.internal`. |
| T2 | Docker sans sudo | Basse | `sudo usermod -aG docker $USER && newgrp docker` dans WSL pour éviter sudo à chaque `docker restart`. |
| T3 | Reload API sans restart | Basse | Le container NestJS ne capte pas les changements depuis Windows (inotify). Envisager `ts-node-dev --watch` avec polling dans le Dockerfile dev. |
| T4 | Tests S5 | Moyenne | E2E Playwright pour la gestion des utilisateurs (7 scénarios écrits mais non exécutés contre l'API réelle). |

---

*Dernière mise à jour : 2026-08-21*
