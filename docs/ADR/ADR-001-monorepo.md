# ADR-001 — Structure monorepo sans nx/turborepo

**Date :** 8 août 2026  
**Statut :** Accepté  
**Décideurs :** Karlin TCHOUMI, Daniel NGANTCHOU

## Contexte

Projet à durée courte (Sprint S1–S4, fin août 2026), équipe de 3 développeurs, livraison V1 contractuelle.

## Décision

Monorepo simple (deux dossiers `backend/` et `frontend/` à la racine) sans outil de gestion de monorepo (nx, turborepo, lerna).

## Raisons

- Complexité réduite pour une petite équipe
- Pas de courbe d'apprentissage sur nx/turborepo
- Suffisant pour 2 applications et une durée de projet courte
- Docker Compose gère l'orchestration locale

## Conséquences

- Les scripts npm ne sont pas partagés entre les deux applications
- Chaque développeur doit `cd backend` ou `cd frontend` avant de lancer les commandes
