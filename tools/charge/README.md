# Test de charge

`charge.mjs` simule des utilisateurs connectés (consultation de la liste, recherche, fiche, tableaux de bord, filtres) et
mesure les temps de réponse par action. Aucune dépendance, Node 22.

```
CHARGE_URL=http://localhost:3020/api/v1 CHARGE_PASSWORD=... node tools/charge/charge.mjs 50,100,250,500
```

Réglages : `CHARGE_DUREE` (secondes mesurées par palier, 60 par défaut), `CHARGE_REFLEXION_MS=min,max` (pause d'un
utilisateur entre deux actions : `1500,4000` par défaut, test de contrainte ; `8000,15000` pour un usage de bureau).
Chaque palier démarre par une montée en charge, exclue des mesures.

**À lancer seulement contre une copie jetable de la base.** Les comptes `charge.national|region|district|aire@exemple.cm`
doivent exister (rôles ADMIN_NATIONAL, POINT_FOCAL_REGIONAL, EQUIPE_CADRE_DISTRICT, RESPONSABLE_FOSA, non provisoires).

## Pour une mesure fidèle
- Base dont le **schéma vient des migrations** (`npm run migration:run`), puis les données copiées dedans : une base créée par
  `synchronize` n'a pas les index de recherche que seules les migrations créent, et donne des temps trop mauvais.
- API en mode production (`NODE_ENV=production`), de préférence dans un conteneur du même réseau que la base.

## Mesures du 2 décembre 2026 (38 228 agents, poste de développement : 12 cœurs logiques pour le générateur, l'API et la base)

Engagement de la proposition technique : 95 % des requêtes en 2 s ou moins, 500 utilisateurs simultanés, 30 000 fiches.

| Étape | Débit soutenu | 95e centile (100 / 250 / 500 utilisateurs, clics rapprochés) |
|---|---|---|
| Départ | environ 9 requêtes/s | 13 s / 29 s / 32 s (90 % d'erreurs à 500) |
| Cache des indicateurs et pool de connexions | environ 60 requêtes/s | 0,2 s / 3,3 s / 7,7 s |
| Index de la liste par défaut, cache du total et des filtres | environ 60 à 80 requêtes/s | 0,3 s / 1,9 s / 5,2 s |

**Résultat : l'engagement n'est pas tenu à 500 utilisateurs sur ce poste.** Avec un usage de bureau (une action toutes les 8 à
15 s, soit environ 40 requêtes/s), la médiane est d'environ 0,4 s mais le 95e centile reste autour de 3 s : la capacité
(environ 60 requêtes/s) est trop proche de la charge. À 250 utilisateurs, l'engagement est tenu ou frôlé selon la série.

## Ce qui limite encore
- **La base de données** (plusieurs cœurs saturés) : la liste filtrée par **périmètre géographique** et la **recherche** sont les
  requêtes les plus coûteuses (parcours du tri par date jusqu'à trouver 20 fiches du territoire). Correction identifiée : résoudre
  une fois les localités du périmètre en liste d'identifiants (mise en cache) et indexer `adresse_quartier_id`, `adresse_region`,
  `adresse_district` ; elle touche tous les écrans qui filtrent par territoire, donc à traiter avec ses propres tests.
- **Un seul processus Node** (un cœur) : plusieurs exemplaires de l'API derrière nginx multiplieraient le débit, mais le limiteur
  de tentatives de connexion et les caches sont par processus (à partager, par exemple par Redis).
- Le serveur du MINSANTE n'est pas ce poste : refaire la mesure sur la machine cible avant de conclure.
