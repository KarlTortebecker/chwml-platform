# Base nettoyée des ASC : bilan de la v2 (20/10/2026)

Fichier : `base ASC nettoyees format import v2.xlsx` (feuille `instances`, 40 764 lignes, 111 colonnes), comparé
à la v1 du 18/10 (40 854 lignes, 110 colonnes). Les lignes se retrouvent une à une par `instanceID`.
Aucune donnée nominative n'est reprise dans ce document.

Méthode : comparaison ligne à ligne des deux fichiers, et rapprochement géographique avec **le code même de
l'import** (`IndexGeo`) sur le référentiel 2024 (205 districts, 1 922 aires). La v2 n'est **pas encore
importée** dans la base de développement : voir §5.

## 1. Les cinq points remontés à la DOSTS

| # | Constat sur la v1 | Dans la v2 | Verdict |
|---|---|---|---|
| 1 | 40 854 lignes au lieu de 44 000 ; aucune colonne région, département, arrondissement, commune | 40 764 lignes (90 de moins). **Colonne `REGION` ajoutée**, renseignée partout, cohérente avec le district pour toutes les lignes. Toujours **pas** de département, arrondissement ni commune | Région réglée ; le reste demeure |
| 2 | 10 722 CNI de remplissage ; 477 lignes à CNI répétée ; 38 doublons probables ; 153 sans nom | CNI de remplissage **vidées** (10 991 cellules modifiées) : 57 valeurs douteuses restent, 29 275 CNI renseignées (71,8 %). CNI répétée : **320 lignes** (149 valeurs). Doublons nom + prénom + naissance : **24 lignes** (12 groupes). **Plus aucune ligne sans nom** (153 complétées avec le champ « Org unit ») | Très amélioré ; 320 + 24 lignes à revoir |
| 3 | 219 districts contre 205 ; 2 175 aires contre 1 922 ; aires inconnues ; 3 districts absents | **207** districts (les trois absents du référentiel demeurent : Niete 145 agents, Mayo Baleo 71, Nkolafamba 20) ; **2 159** aires dont 367 inconnues du référentiel, **5 969 agents** concernés (v1 : 6 085). 181 districts et 463 aires corrigés | Peu changé : le référentiel 2024 est en cause, pas la saisie |
| 4 | 4 969 naissances au 1er janvier ; 6 719 dates de délivrance illisibles ; 391 orthographes d'organisations ; 1 818 « Autre » | 1er janvier : **4 956**, inchangé. Dates de délivrance illisibles : **1 078** (10 041 en v1, CNI de remplissage comprises). Organisations : **233 valeurs distinctes** (2 584 lignes normalisées), mais la plupart restent hors de la liste fermée. **« Autre » : 4 001 au lieu de 1 818**, voir ci-dessous | Partiel, et une régression |
| 5 | 16 % sans date de dernière supervision ; fréquence « mensuelle » hors cahier des charges ; 1 402 motivations sans montant ; 626 contractualisés sans organisation | Inchangés : 83,6 % ont une date ; **8 399** fréquences « mensuelles » ; **1 396** motivations sans montant ; **721** contractualisés sans organisation | Non traité |

### La régression sur les catégories

La v2 a rangé sous « Autre » des catégories que la v1 portait explicitement :

| Catégorie en v1 | Lignes | En v2 |
|---|---:|---|
| `DISTRIBUTEUR_COMMUNAUTAIRE` | 2 116 | `AUTRE`, précision « Distributeur communautaire » (2 121 + 32 variantes de casse) |
| `MENTORS_COMMUNAUTAIRES_TB` | 51 | `AUTRE`, précision « Mentor communautaire TB » |
| `PAPA_CHAMPION` | 13 | `AUTRE`, précision « Papa champion » |
| `other` et intitulés hors liste | 12 | `AUTRE` |

La précision est dans la colonne `AUTRE_CAT_ASC` (3 804 renseignées sur 4 009 lignes « Autre »). Les plus
fréquentes : Distributeur communautaire (2 153), **ASC (741)**, Mobilisateur (75), Mentor communautaire TB (51),
Mobidist (67), « Dc » (40), Personnel de santé (28), Infirmière (25).

## 2. Ce que fait désormais l'import

- **La précision est lue** (colonne « Autre catégorie », reconnue sous `AUTRE_CAT_ASC`) et **conservée** sur la
  catégorie (`precisionAutre`, visible sur la fiche détaillée), au lieu d'être perdue.
- Quand la précision désigne **sans ambiguïté** une catégorie que nous avons (distributeur communautaire, mentor
  communautaire TB, papa champion), c'est cette catégorie qui est retenue : les 2 100 distributeurs redeviennent
  des distributeurs.
- « ASC », « Dc », « Mobidist », « Mobilisateur » restent **« Autre »** avec leur précision, en attendant la décision de
  la DOSTS (« ASC » veut-il dire ASCp ? « Dc » distributeur communautaire ?).
- 49 tests de l'import (4 de plus), migration `PrecisionCategorie` pour la nouvelle colonne.

Rapprochement géographique attendu de la v2 (code de l'import) : **0 ligne rejetée** pour région absente
(90 en v1), 236 lignes avec un district inconnu et 5 969 avec une aire inconnue, conservés en clair avec un
avertissement, sans rejet.

## 3. Ce qu'il faut demander à la DOSTS

1. **Catégories** : confirmer que les distributeurs communautaires, mentors TB et papas champions sont des
   catégories à part entière ; dire ce que veulent dire « ASC », « Dc », « Mobidist », « Mobilisateur »
   (741 + 40 + 67 + 75 agents), et pour les autres précisions (infirmière, aide-soignante, vaccinateur…) s'il faut
   créer des catégories ou les laisser en « Autre ».
2. **Aires et districts** : la liste à jour des aires de santé (367 noms inconnus, 5 969 agents) et des districts
   (Niete, Mayo Baleo, Nkolafamba). C'est ce qui limite la carte au niveau aire : 15 % des agents n'y apparaissent pas.
3. **Département, arrondissement, commune** : toujours absents. Sans eux, « Top 10 des départements » reste vide
   et la répartition par commune est impossible.
4. **Doublons** : 320 lignes à CNI répétée et 24 lignes à nom + prénom + naissance identiques (liste fournie par
   l'import, rapport de simulation). Savoir lesquelles sont de vrais doublons.
5. **Organisations contractuelles** : la liste fermée en compte 18. La v2 en contient 233 valeurs, dont de gros
   effectifs absents de la liste : **MINSANTE / État (114 lignes)**, **OSCD (65)**, **Structure sanitaire (45)**,
   UNICEF (11), CEPROSCON (16), SHEMKA (14), CHRAC (14)… et « GC7 » (21), qui désigne le cycle de subvention du
   Fonds mondial. Étendre la liste, ou accepter « Autres » avec précision.
6. **Supervision et contrats** : fréquence « mensuelle » (8 399 agents) à intégrer à la liste ; 1 396 motivations
   sans montant ; 721 contractualisés sans organisation (626 en v1 : la normalisation des organisations en a
   vidé 95).
7. **Dates de naissance** : 4 956 au 1er janvier, donc estimées. L'âge de ces agents est approximatif dans la
   pyramide.
8. **Les 90 lignes retirées** de la v1 : 58 portaient une CNI présente sur une autre ligne, 7 étaient identiques à
   une ligne conservée. Confirmer qu'il s'agit de doublons supprimés.

## 4. Intégration du travail du Dr Wasnyo : vérifications (20/10/2026)

Effectuées sur la base de la v1 (40 606 fiches validées) du poste de développement :

| Vérification | Résultat |
|---|---|
| Effectifs de l'API `/geospatial/couverture` contre le registre | **Identiques** au niveau région : 38 249 actifs, 13 757 ASCp actifs, 2 357 inactifs, comme le calcul direct en base |
| Fiches rattachées à chaque niveau | Régions 40 606 sur 40 606 ; districts 40 572 (34 sans district) ; **aires et départements 34 633 (85,3 %)** : les 5 973 autres ont une aire inconnue du référentiel. Les cartes aire et département sous-estiment donc d'environ 15 % |
| Classes de couverture | Cohérentes : 6 districts « population manquante » (districts récents), 8 « aucun ASCp actif » |
| Accès | 401 sans jeton ; 400 sur un niveau inconnu ; liste fermée des fichiers AccessMod (404 sur `inconnu.json` et sur les tentatives de remontée de dossier `../`) |
| Page `/geospatial` | S'affiche sans erreur, 20 symboles proportionnels, fonds de carte chargés. Seul avertissement de console : le composant `Drawer` d'Ant Design (propriété `width` dépréciée), sans effet |
| Permission | `ASCP_STATS_READ` : de l'agrégat, jamais une fiche nominative ; le périmètre géographique de l'utilisateur s'applique |

Points toujours ouverts (voir `docs/integration-webgis-wasnyo.md`) : correspondance des catégories PE/MM, source de
population, licence de l'imagerie ArcGIS, nouvelles couches pour les districts et aires récents.
