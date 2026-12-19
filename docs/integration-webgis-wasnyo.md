# Module géospatial : intégration du SIG-ASC du Dr Wasnyo

Menu **Analyse géospatiale** (route `/geospatial`). Il intègre au LMASC le WebGIS « SIG-ASC » livré par le Dr Yves Wasnyo (DOSTS) le 18/10/2026 (`SIG_ASC_DOSTS.zip`, dépôt `github.com/Yvesflo/asc-geospatial`, documentation `documentation_technique_migration.md`).

Cadre fixé à la réunion DOSTS du 09/10/2026 : section dédiée du LMASC, charte harmonisée, passerelle d'API, accès réservé aux utilisateurs connectés.

## Ce que fait le module

| Module | Contenu | Source des données |
|---|---|---|
| Couverture en ASC | 5 cartes : effectifs actifs par catégorie, « Autre » comprise (symboles proportionnels), classe de couverture normative en ASCp, habitants par ASC, effectif et part d'inactifs | Effectifs : **registre LMASC**, calculés à chaque requête. Population : WorldPop (couches du SIG-ASC) |
| Ciblage du besoin en ASC | Population à plus de 5 km d'une formation sanitaire, raster de population non couverte | AccessMod (fichiers du SIG-ASC, servis tels quels) |

Niveaux : régions, départements, districts de santé, aires de santé (arrondissements calculés, désactivés comme dans l'original). Export A4 300 DPI et CSV, interface bilingue (langue du LMASC), tour guidé.

## Architecture

- **API** (`backend/src/geospatial`), permission `ASCP_STATS_READ` (celle des tableaux de bord : de l'agrégat, jamais une fiche nominative) :
  - `GET /geospatial/couverture?niveau=regions|departements|arrondissements|districts_sante|aires_sante` : la couche du SIG-ASC avec les champs du contrat de données (§4 de sa documentation) calculés depuis le registre pour le **périmètre de l'utilisateur** : `EFF_TOT_A`, `EFF_ASCP_A`, `EFF_ACC_A`, `EFF_APS_A`, `EFF_PE_A`, `EFF_MM_A`, `EFF_RC_A`, `EFF_OTH_A`, `EFF_TOT_I`, `PCT_INACT`, `RATIO_ASCP`, `RATIO_TOT`, `CLASSE_CVG`, `NB_AIRES`. Un membre `meta` donne le nombre de fiches prises en compte et rattachées à la couche ;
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
- **Catégories** : un agent à plusieurs catégories compte dans chacune, une seule fois dans le total. Depuis le 29/10/2026, les distributeurs communautaires, mentors TB, papas champions et « Autre » du registre forment la carte **« Autre »** (`EFF_OTH_A`).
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

## Mise à jour du 29/10/2026 (`SIG_ASC_DOSTS (2).zip`)

Comparée à la livraison du 18/10 (même dépôt, mêmes dépendances, `package.json` identique).

**Code** : `CouvertureAscMap`, `CouvertureAscSidePanel`, `Sidebar`, `Header`, `Livrable3SidePanel`, `Livrable3RealNeed`, `GuidedTour`, `FloatingBasemapSwitcher`, `coverageConfig`, `coverageExportUtils` modifiés ; `data/mockGisData.ts` renommé `data/translations.ts`.

| Changement chez le Dr Wasnyo | Reprise dans le LMASC |
|---|---|
| Catégorie **« Autre »** (`EFF_OTH_A`, couleur violette) : 8 cartes d'effectifs, planche d'export 2×4, colonne CSV « Autre » | Reprise. L'API calcule `EFF_OTH_A` (distributeurs communautaires, mentors TB, papas champions, « Autre » du registre) |
| Bandeau et filigrane « données factices » supprimés (`SHOW_MOCK_BANNER`) | Repris (code mort retiré) |
| Numéros « 1., 2a., 2b., 3a., 3b. » retirés des libellés (barre, titres, exports) | Repris partout (la barre horizontale l'était déjà chez nous) |
| Total des catégories du panneau latéral calculé depuis la configuration (le « Total actifs » n'était pas sommé) | Repris |
| Couleur d'interface orange/jaune `#f6ae12`, textes sombres sur fond jaune | **Non repris** : charte verte du LMASC |
| « Cible OMS » (80 %) inchangé chez lui | Inchangé chez nous : « Cible SND30 » |
| Couches : classification `Classification` (Rural / Semi-Urbain / Urbain) et `Categorie_AS` (Rurale / Urbaine) par aire ; `popTotal` nouvelle population (30,2 M), ancienne en `popTot_2020` (26,1 M), `pctCov_2020`, `popTot_ZS1` ; AccessMod à 60 minutes (`popTravelTime_60`, `popCoveredPercent_60`) ; `NB_DISTRICTS`, `NB_AIRES_COUVERTES`, `TAUX_COUVERTURE`, `NB_AIRES_NON_RESOLUES`, `match_quality` | Couches rechargées par l'outil. Géométrie, noms, codes, populations, classification, AccessMod conservés ; **tous les effectifs et indicateurs dérivés retirés** (y compris `EFF_OTH_A`, `TAUX_COUVERTURE`, `match_quality`) |
| `Access5km_aires_sante.json` allégé (noms de district, région, etc. retirés) | Repris tel quel ; l'interface ne le lit pas |

**Ses effectifs ne sont plus fictifs** en apparence : 34 996 agents actifs, par catégorie (ASCp 12 155, ACCRA 407, APS 521, PE 244, MM 213, RC 17 284, Autre 3 457), 0 inactif, avec un champ `match_quality` de rapprochement avec les aires. Ils ne sont pas repris : la LMASC calcule les siens depuis son registre, pour le périmètre de l'utilisateur. Ils serviront de point de comparaison quand le registre sera chargé.

**Cohérence avec le référentiel** : sa classification concorde avec la nôtre pour 1 896 des 1 900 aires rapprochées par code (99,8 %). Ses couches restent celles de 2024 (1 922 aires, 211 districts, 1 908 codes `Code_AS` distincts) : 351 aires du référentiel (2 251) n'y figurent pas.

Points ouverts nouveaux : contenu exact de sa catégorie « Autre » ; source et année de sa nouvelle `popTotal` (et de `Pop_2026` des districts, 31,9 M) ; utilisation de la classification pour une norme rural / urbain par aire ; `TAUX_COUVERTURE` (part d'aires conformes, non affichée dans son interface) ; nouvelles couches pour les 351 aires et 3 districts récents.

## Mise à jour du 18/12/2026 (`SIG_ASC_DOSTS (1).zip`, avec l'annexe A « Dictionnaire des champs »)

Livraison alignée sur son rapport analytique du 16/12 : cinq cartes de plus, de nouveaux champs et une règle de classement par milieu de résidence.

**Chez lui** : cartes « Habitants par ASCp » (`map-r1`, 4 classes), « Part d'aires bien couvertes » (`map-r2`, niveaux agrégés), accessibilité (`map-s3`), population éloignée (`map-s4`) et priorisation des aires (`map-prio`, croisement couverture × accessibilité, export CSV) ; curseurs d'opacité ; classes `couverte` / `sous_couverte` / `aucun_ascp_actif` / `donnee_manquante` (la classe « couverte si urbain » disparaît) ; population WorldPop 2026.

**Reprise** : `python tools/geo/porter-sig-asc.py <son src>` applique les retouches d'intégration (`fetchSig`, couches de l'API, charte du LMASC, « Cible SND30 », panneaux dans la zone de contenu de la page, mentions « registre LMASC »), puis `--imports-inutiles` retire les imports que tsc signale ; reste à corriger à la main quelques variables inutilisées. `GeospatialPage` reprend la navigation de son `App.tsx` (les cartes d'accessibilité se lisent dans le module « Ciblage » mais s'affichent avec le composant de couverture). Couches : `tools/geo/preparer-couches-sig.mjs` (retire aussi `POP_TOT`, `STATUT_SRC`, `match_quality*`).

**Serveur** (`backend/src/geospatial`, règles de l'annexe A) :
- Effectifs lus **par aire** ; régions, départements, arrondissements et districts additionnent leurs **aires documentées** (comme son rapport). Les fiches sans aire reconnue n'entrent donc pas dans ces totaux (`meta.fiches` / `meta.rattachees` les compte).
- Classe d'une aire : norme de son milieu (`Categorie_AS` : 1 ASCp pour 1 000 hab. en rural et semi-urbain, 2 500 en urbain) ; territoire agrégé : norme rurale. `donnee_manquante` : aire sans aucune fiche ; ratio nul par convention si l'effectif documenté est nul.
- Champs ajoutés : `POP_TOT` (population des aires documentées), `NB_AIRES_COUVERTES`, `NB_AIRES_NON_RESOLUES`, `TAUX_COUVERTURE` (aires conformes / aires documentées), `EFF_ASCP_NR` et `EFF_ASCP_ANR`.
- Agents `RETIRE` exclus ; agents `NON_RECENSE` (champ personnalisé `situation_recensement`) comptés seulement dans `EFF_ASCP_NR`, plus parmi les actifs.

**Contrôle** (base de développement, 38 576 fiches) contre ses couches du 13/12 : effectif d'ASCp identique pour 1 703 aires sur 1 806 ; classe identique pour 1 841 des 1 922 aires ; ASCp des régions 8 259 chez nous, 8 179 chez lui (+1 %). Écarts à attendre : la base de développement porte 182 fiches de listes qu'il n'a pas, et son rapprochement par noms diffère du nôtre par codes.

**Points ouverts** : 33 arrondissements de sa couche ne se rattachent à aucune aire par leur nom (et les districts Gawar et Tourou, qui n'ont pas d'aire sous ce nom) : ils restent vides ; la couche des aires date de 2024 (1 922 aires) ; `Classification` (Rural / Semi-Urbain / Urbain) est remplacée par `Categorie_AS` pour la norme.

**19/12 :** libellés du registre alignés sur ceux du SIG-ASC et du rapport : « Pair éducateur » (`PERE_EDUCATEUR`) et « Mère mentor » (`MERE_NAVIGATEUR`) ; les codes ne changent pas et l'import lit toujours les anciens intitulés.
