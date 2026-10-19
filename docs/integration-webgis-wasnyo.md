# Module géospatial : intégration du SIG-ASC du Dr Wasnyo

Menu **Analyse géospatiale** (route `/geospatial`). Il intègre au LMASC le WebGIS « SIG-ASC » livré par le Dr Yves Wasnyo (DOSTS) le 18/10/2026 (`SIG_ASC_DOSTS.zip`, dépôt `github.com/Yvesflo/asc-geospatial`, documentation `documentation_technique_migration.md`).

Cadre fixé à la réunion DOSTS du 09/10/2026 : section dédiée du LMASC, charte harmonisée, passerelle d'API, accès réservé aux utilisateurs connectés.

## Ce que fait le module

| Module | Contenu | Source des données |
|---|---|---|
| Couverture en ASC | 5 cartes : effectifs actifs par catégorie (symboles proportionnels), classe de couverture normative en ASCp, habitants par ASC, effectif et part d'inactifs | Effectifs : **registre LMASC**, calculés à chaque requête. Population : WorldPop (couches du SIG-ASC) |
| Ciblage du besoin en ASC | Population à plus de 5 km d'une formation sanitaire, raster de population non couverte | AccessMod (fichiers du SIG-ASC, servis tels quels) |

Niveaux : régions, départements, districts de santé, aires de santé (arrondissements calculés, désactivés comme dans l'original). Export A4 300 DPI et CSV, interface bilingue (langue du LMASC), tour guidé.

## Architecture

- **API** (`backend/src/geospatial`), permission `ASCP_STATS_READ` (celle des tableaux de bord : de l'agrégat, jamais une fiche nominative) :
  - `GET /geospatial/couverture?niveau=regions|departements|arrondissements|districts_sante|aires_sante` : la couche du SIG-ASC avec les champs du contrat de données (§4 de sa documentation) calculés depuis le registre pour le **périmètre de l'utilisateur** : `EFF_TOT_A`, `EFF_ASCP_A`, `EFF_ACC_A`, `EFF_APS_A`, `EFF_PE_A`, `EFF_MM_A`, `EFF_RC_A`, `EFF_TOT_I`, `PCT_INACT`, `RATIO_ASCP`, `RATIO_TOT`, `CLASSE_CVG`, `NB_AIRES`. Un membre `meta` donne le nombre de fiches prises en compte et rattachées à la couche ;
  - `GET /geospatial/ciblage/:fichier` : données AccessMod (liste fermée de fichiers).
- **Couches** (`backend/src/geospatial/couches`) : préparées par `node tools/geo/preparer-couches-sig.mjs <public/data du SIG-ASC>`, qui retire les effectifs **fictifs** du livrable et garde géométrie, noms, codes, population et résultats AccessMod. À relancer quand le Dr Wasnyo livre de nouvelles couches.
- **Interface** (`frontend/src/geospatial/sig-asc`) : le code du SIG-ASC repris tel quel, à ces adaptations près :
  - données lues par l'API au lieu de fichiers statiques : `fetch` → `fetchSig` (`acces.ts`), et `GEOJSON_FILES` pointe sur l'API, comme le prévoit sa documentation (§5.4) ;
  - en-tête d'origine remplacé par celui du LMASC (langue, session) et par la barre de la page `GeospatialPage.tsx` (titre, crédit, export) ;
  - vert MINSANTE `#006948` remplacé par le vert de la charte du LMASC `#2a7b41` ;
  - Tailwind limité au module : utilitaires générés depuis ce dossier seulement, sans remise à zéro globale (les écrans Ant Design ne changent pas), remise à zéro équivalente sous `.sig-asc` ;
  - code mort retiré pour passer la vérification TypeScript du LMASC, plus stricte (aucun changement de comportement).

## Règles de calcul

- **Actifs** : statut fonctionnel « Actif ». **Inactifs** (« à remplacer ») : « Inactif » et « Décédé ». Fiches fusionnées exclues.
- **Catégories** : un agent à plusieurs catégories compte dans chacune, une seule fois dans le total. Les distributeurs communautaires, mentors TB, papas champions et « Autre » comptent dans le total sans carte propre.
- **Correspondance des catégories** (à confirmer avec la DOSTS) : `EFF_PE_A` = « Père éducateur » du registre (le SIG-ASC dit « Pairs éducateurs »), `EFF_MM_A` = « Mère navigateur » (« Mères mentors » dans le SIG-ASC). Les libellés des cartes suivent le registre.
- **Classe de couverture** : habitants par ASCp actif ≤ 1 000 : couverte ; 1 000 à 2 499 : conforme en milieu urbain ; ≥ 2 500 : sous-couverte ; aucun ASCp actif ; population manquante.
- **Part d'inactifs** : seulement au-delà de 5 ASC (actifs + inactifs), comme dans le SIG-ASC.
- **Population** : `popTotal` pour les aires, `POP_TOT` pour les autres niveaux (arrondissements : `popTotal` arrondi). Six districts récents de la couche (Gawar, Tourou, Ngambe Tikar, Mayo Baléo, Nkolafamba, Kaïkaï) n'ont pas de population : « population manquante », rien n'est inventé.
- **Rattachement** : régions et districts depuis l'adresse de la fiche ; aires par le code de l'aire au référentiel (`Code_AS`, 1 900 aires sur 1 922), à défaut par district + nom ; départements et arrondissements en additionnant leurs aires (les fiches n'en portent pas). Un district récent qui reprend le code de son district d'origine ne reçoit pas ses agents.

## Points ouverts (à voir avec la DOSTS et le Dr Wasnyo)

1. Correspondance des catégories PE/MM ci-dessus ; carte propre pour les distributeurs communautaires (2 116 agents) ?
2. Source officielle de population : WorldPop (couches du SIG-ASC) ou chiffres du MINSANTE ?
3. Fonds de carte : OpenStreetMap, OSM Humanitaire et imagerie ArcGIS sont chargés depuis Internet ; vérifier la licence ArcGIS pour un usage institutionnel et prévoir le cas hors connexion.
4. Districts et aires récents absents du référentiel 2024 (Nkolafamba, Mayo Baléo, Niete, aires découpées) : nouvelles couches à demander.
5. Mise à jour des résultats AccessMod quand la liste des FOSA de la MFL sera disponible.
