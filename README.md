# CHWML Platform

**Plateforme nationale Community Health Worker Master List**

SNT Partners × CHAI Cameroun / MINSANTE-DOSTS

## Stack technique

| Couche | Technologie |
|--------|-------------|
| Backend | NestJS 10 + TypeScript + TypeORM |
| Base de données | PostgreSQL 15 + PostGIS |
| Frontend | React 18 + Vite + Ant Design |
| Offline | Dexie.js (IndexedDB) + Workbox PWA |
| Interop | OpenHIM + HL7 FHIR R4 |
| Infra dev | Docker Compose |

## Démarrage rapide

```bash
# 1. Cloner
git clone https://github.com/KarlTortebecker/chwml-platform.git
cd chwml-platform

# 2. Configurer l'environnement
cp .env.example backend/.env

# 3. Démarrer les services (PostgreSQL + Redis + API)
cd docker && docker compose up -d

# 4. Frontend
cd frontend && npm install && npm run dev
```

## Structure

```
chwml-platform/
├── backend/    # NestJS API
├── frontend/   # React + Vite + Ant Design
├── docker/     # Docker Compose dev
└── docs/ADR/   # Architecture Decision Records
```

## Équipe

| Nom | Rôle |
|-----|------|
| Karlin TCHOUMI | Chef de Projet + Fullstack |
| Daniel NGANTCHOU | Architecte |
| Frantz Dimitri TAPAMO | DevOps |
