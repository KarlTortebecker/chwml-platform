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
│   └── ADR/
│       └── ADR-001-monorepo.md
├── .env.example
└── .gitignore
```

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
| Abel TEDONGMOUO | Ingénieur | — |
| Frantz Dimitri TAPAMO | DevOps | — |

---

*CHAI Cameroun / MINSANTE-DOSTS — Sprint S1 · Août 2026*
