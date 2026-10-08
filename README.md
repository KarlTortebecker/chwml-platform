# CHWML Platform

**Plateforme nationale Community Health Worker Master List**

SNT Partners × CHAI Cameroun / MINSANTE-DOSTS

## Stack technique

| Couche | Technologie |
|--------|-------------|
| Backend | NestJS 11 + TypeScript + TypeORM |
| Base de données | PostgreSQL 15 + PostGIS |
| Cache / Files | Redis 7 |
| Frontend | React 18 + Vite + Ant Design |
| Offline | Dexie.js (IndexedDB) + Workbox PWA |
| Interop | OpenHIM + HL7 FHIR R4 |
| Runtime | Node.js 22 LTS (via nvm) |
| Infra dev | Docker Compose |

## Prérequis

- Node.js 22 LTS (via [nvm](https://github.com/nvm-sh/nvm))
- Docker Desktop (ou Docker Engine sous WSL2)
- Git

## Démarrage rapide

```bash
# 1. Cloner
git clone https://github.com/KarlTortebecker/chwml-platform.git
cd chwml-platform

# 2. Configurer l'environnement backend
cp .env.example backend/.env
# Éditer backend/.env : secrets JWT, DATABASE_URL, REDIS_URL…

# 3. Démarrer les services (PostgreSQL 15+PostGIS + Redis + API NestJS)
cd docker && docker compose up -d

# 4. Vérifier les services
docker ps
# API Swagger : http://localhost:3000/api/docs

# 5. Activer l'extension PostGIS (première fois)
docker exec -it chwml_postgres psql -U chwml -d chwml_dev \
  -c "CREATE EXTENSION IF NOT EXISTS postgis;"

# 6. Frontend (dans un autre terminal)
cd frontend
npm install
npm run dev
# → http://localhost:5173
```

## Structure du monorepo

```
chwml-platform/
├── backend/          # NestJS 11 API
│   ├── src/
│   │   ├── main.ts
│   │   └── app.module.ts
│   ├── Dockerfile
│   └── package.json
├── frontend/         # React 18 + Vite + Ant Design
│   └── src/
├── docker/
│   └── docker-compose.yml   # PostgreSQL + Redis + API
├── docs/
│   ├── analyse-technique-modele-domaine-ASCp.md
│   ├── import-agents.md                      # import en masse des agents
│   ├── formulaire-modifiable.md              # champs ajoutés et champs d'origine réglables
│   ├── pyramide-profils-manuel-gouvernance.md
│   ├── rapport-taches-et-questions-DOSTS.md  # avancement et questions à la DOSTS
│   ├── interoperabilite-MFL-S16-S18.md
│   └── ADR/
│       └── ADR-001-monorepo.md
├── tools/
│   ├── geo/              # conversion du shapefile des aires de santé
│   └── import/           # fichiers d'essai de l'import des agents
├── SUIVI-DEV.md          # journal d'avancement et dette technique
├── .env.example
└── .gitignore
```

## Déploiement sur le serveur de test

Chaque envoi sur `dev` déclenche `.github/workflows/deploy.yml` : mise à jour du code sur le
serveur, reconstruction de la pile Docker, vérification que l'API répond, puis
`npm run seed:catalogue`.

- **Schéma** : l'API tourne en mode `development`, donc TypeORM crée et met à jour les tables,
  colonnes et index à son démarrage. Les fichiers de `backend/src/database/migrations/` ne sont
  **pas** exécutés (voir T5 dans `SUIVI-DEV.md`) ; ils décrivent les mêmes évolutions pour la
  future migration de référence.
- **Catalogue et données de référence** : `seed:catalogue` ne rejoue que si ses sources ont
  changé (empreinte en base) : droits et rôles, menu, régions, départements, arrondissements,
  205 districts et 1 922 aires de santé, liste des organisations contractuelles. Il ne crée aucun
  compte et n'écrase pas une liste retouchée depuis l'administration.
- **Reprises de données** idempotentes, rejouées avec le catalogue : fiches déjà validées passées à
  l'état « validée », identifiants nationaux `ASCP-…` passés en `ASC-…`.
- Les droits se lisent à la connexion : après un déploiement qui en ajoute, se reconnecter.

## Branches

| Branche | Usage |
|---------|-------|
| `main` | Production / releases |
| `dev` | Intégration continue (PR → dev) |

## Équipe

| Nom | Rôle | GitHub |
|-----|------|--------|
| Karlin TCHOUMI | Chef de Projet + Fullstack | [@KarlTortebecker](https://github.com/KarlTortebecker) |
| Daniel NGANTCHOU | Architecte | — |
| Frantz Dimitri TAPAMO | DevOps | — |

---

*CHAI Cameroun / MINSANTE-DOSTS — Sprint S1 · Août 2026*
