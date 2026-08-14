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
- Note : `perimetreLocaliteId` reporté à S10 (dépend du référentiel géographique)

### Correctifs transversaux ✅
- **Fix filtre région ASCp** : `base.adresse = { region }` au lieu de `base.adresse_region` dans `ascp.service.ts` (embedded TypeORM attend le chemin objet, pas le nom de colonne)
- **Fix proxy Vite** : `vite.config.ts` proxy `/api` → WSL IP ; `api.ts` baseURL relative `/api/v1`
- **Pagination modulable** : sélecteur 10 / 20 / 50 / 100 par page sur les listes ASCp et Utilisateurs, avec compteur `X–Y sur Z`

---

## À faire — Backlog priorisé

### S6 — Fiche détail ASCp *(priorité haute)*
- `GET /ascp/:id` enrichi avec toutes les relations TypeORM (background, formations, activités, contrats, supervisions, affectations)
- Page frontend `/agents/:id` en onglets :
  - Onglet I : Identification & Localisation
  - Onglet II : Background professionnel
  - Onglet III : Parcours de formation
  - Onglet IV : Suivi, supervision & financement
- Entités déjà présentes : `BackgroundProfessionnel`, `ParcoursFormation`, `Activite`, `Supervision`, `Contrat`, `DifficulteRencontree`

### S7 — Saisie complète multi-étapes
- Formulaire création en 5 étapes (sections I–V du cahier des charges §9)
- Enrichissement de `CreateAscpDto` avec tous les champs requis
- Upload de photo ASCp (Multer déjà en dépendance backend)

### S8 — Workflow DemandeModification
- Entité `DemandeModification` déjà définie (`gouvernance/entities/`)
- Toute modification d'une fiche validée crée une demande (statut PENDING)
- Approbation par POINT_FOCAL_REGIONAL ou EQUIPE_CADRE_DISTRICT selon le périmètre
- Notifications in-app (badge)

### S9 — Journal d'audit
- Entité `AscpAuditLog` déjà présente (`ascp/entities/`)
- Backend : alimentation automatique sur CREATE / UPDATE / VALIDATE / REJECT
- Frontend : onglet "Historique" sur la fiche détail + page admin `/audit`

### S10 — Référentiel géographique (admin)
- CRUD localités (`Localite` : région → district → aire de santé → FOSA)
- Import CSV des localités officielles Cameroun
- Utilisé dans : périmètre des rôles, localisation ASCp, filtres

### S11 — PWA offline (agents terrain)
- Service Worker Workbox pour mise en cache des pages
- Dexie.js (IndexedDB) pour file de synchronisation des fiches créées hors ligne
- Sync background au retour en ligne
- Page "Mode hors-ligne" avec indicateur de connexion

### S12 — Interopérabilité FHIR / OpenHIM
- Exposition des ASCp au format HL7 FHIR R4 (`Practitioner` resource)
- Channel OpenHIM pour les systèmes DHIS2 / OpenMRS
- Mapping DTO → FHIR R4 Practitioner

---

## Points techniques ouverts

| # | Sujet | Priorité | Description |
|---|-------|----------|-------------|
| T1 | WSL IP fragile | Moyenne | `172.25.203.95` dans `vite.config.ts` change au redémarrage WSL. Utiliser `hostname -I` dans un script de démarrage ou passer par `host.docker.internal`. |
| T2 | Docker sans sudo | Basse | `sudo usermod -aG docker $USER && newgrp docker` dans WSL pour éviter sudo à chaque `docker restart`. |
| T3 | Reload API sans restart | Basse | Le container NestJS ne capte pas les changements depuis Windows (inotify). Envisager `ts-node-dev --watch` avec polling dans le Dockerfile dev. |
| T4 | Tests S5 | Moyenne | E2E Playwright pour la gestion des utilisateurs (7 scénarios écrits mais non exécutés contre l'API réelle). |
