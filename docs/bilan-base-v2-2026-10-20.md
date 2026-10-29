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

## 3 bis. Contrôle de cohérence complet (hors les cinq points)

Classeur à transmettre à la DOSTS : `donnees-test/anomalies-base-v2.xlsx` (onglet Synthèse : une ligne par type
d'anomalie, avec la gravité et l'action demandée ; onglet Détail : l'`instanceID` de chaque ligne concernée, sans
donnée nominative).

**Verdict : la v2 est importable et exploitable pour le rapport du 21/10, mais elle n'est pas une base de
référence.** Aucun défaut ne bloque l'import (0 ligne rejetée pour région, nom ou format). En revanche
**15 974 agents (39 %) portent au moins une anomalie à corriger**, 1 481 en cumulent trois ou plus.

À signaler en priorité (les chiffres de l'import et des tableaux de bord en dépendent) :

| Constat | Lignes | Conséquence |
|---|---:|---|
| **Année d'enrôlement 2026 pour 35 % des agents** (14 323 ; 2 195 en 2025, 3 178 en 2024) | 14 323 | Pic anormal : année par défaut de l'outil de collecte ou recrutement massif ? À confirmer avant de lire une évolution des enregistrements |
| **Dates de délivrance de CNI sans CNI** : la v2 a vidé les CNI de remplissage mais gardé leur date (2020 à 2024) | 10 246 | Dates de remplissage. L'import les ignore désormais quand il n'y a pas de CNI |
| **Contrat ou dates de contrat avec « contractualisé : non »** (1 778) ou vide (199) | 1 977 | Contradiction. Le tableau de bord ne compte plus ces contrats à l'indicateur 7 |
| **Besoin de renforcement « oui » sans aucun module cité** | 4 661 (15 % des « oui ») | L'indicateur 11 est sous-estimé |
| **Fréquence de supervision sans date de dernière supervision** | 4 211 | Comptés « non supervisés » à l'indicateur 14 |
| Dit formé mais aucun module de formation initiale | 1 349 | Indicateur 10 sous-estimé |
| Année d'enrôlement absente | 3 099 | Indicateur 9 (complétude) |
| Date de naissance absente (2 331) ou au 1er janvier (4 956) | 7 287 | Pyramide des âges approximative |
| Motivation financière sans montant | 1 396 | Montants incomplets |
| Contractualisé sans organisation (721), sans type (44), sans début (119), temporaire sans fin (175) | 721 + … | Indicateurs 6, 7 et 8 par partenaire incomplets |
| Contrats déjà expirés | 902 | À renouveler ou à clore |
| CNI répétée (320 lignes, 149 valeurs) ; même nom, prénom et naissance (24 lignes) | 344 | Doublons à confirmer |
| 933 agents « inactifs » supervisés dans les 90 derniers jours | 933 | Statut ou date à vérifier |
| Supervision antérieure à l'enrôlement (794), contrat antérieur à l'enrôlement (612), enrôlement avant 18 ans (876) | 2 282 | Années contradictoires |
| GPS de la FOSA (198) ou du lieu de travail (136) hors de la région déclarée | 334 | Coordonnées fausses |
| Père éducateur de sexe féminin (30), mère navigatrice de sexe masculin (12) | 42 | Sexe ou catégorie erronés |
| Même téléphone sur 5 agents ou plus (12 numéros, 83 lignes, chacun dans une seule aire) | 83 | Probablement le numéro du superviseur |
| Sexe absent 143 ; statut absent 572 ; catégorie absente 341 ; formation sanitaire absente 59 | 1 115 | Agents hors de certains indicateurs |
| Aucun moyen d'identifier l'agent (ni CNI exploitable ni téléphone) | 2 097 (222 sans date de naissance non plus) | Doublons impossibles à détecter |

Plus bas, à titre d'information : 8 399 fréquences « mensuelles » hors cahier des charges ; 80 photos au format
HEIC (non affichables dans un navigateur) ; 13 colonnes entièrement vides ; 9 aires de santé comptent plus
de 100 agents (Logbessou 1 : 204, Takasko : 161, Mambanda : 147), ce qui peut être réel en zone urbaine ou
révéler des agents tous rattachés à une seule aire. Aucun caractère corrompu, aucun instanceID en double,
aucune date future, aucune fin de contrat antérieure à son début.

Deux corrections côté plateforme à la suite de ce contrôle : l'import ignore une date de délivrance sans CNI, et
l'indicateur 7 (échéances à 90 jours) ne compte que les agents contractualisés.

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

## 5. « Tableau ASC par DS AS catégorie statut » (reçu le 20/10/2026)

Classeur de trois feuilles : `TABLEAU` (une ligne par district, aire, catégorie et statut), `PAR_AIRE` et `PAR_DISTRICT`
(mêmes chiffres en colonnes). Source annoncée : « base des ASC nettoyée v5 (40 764 ASC uniques) ». Règle : un agent
qui déclare plusieurs catégories est compté **une seule fois**, par ordre de priorité ASCp, relais, ACCRA, APS, pair
éducateur, mère mentor, autre.

Contrôle (recalcul depuis la v2, même règle) :

| Vérification | Résultat |
|---|---|
| `TABLEAU` contre la v2 | **Identique** : 5 297 lignes sur 5 297 égales, total 40 764. Le tableau a donc été produit avec un contenu équivalent à la v2 (le « v5 » de la note n'est pas notre « v2 » : demander ce qui les distingue) |
| Régions des districts (`PAR_DISTRICT`) | Concordent avec la colonne `REGION` de la v2 pour les 207 districts |
| **`PAR_AIRE` et `PAR_DISTRICT`** | **Omettent 61 agents** (somme 40 703) : la catégorie « non renseignée » avec un statut « non renseigné » n'a pas de colonne. `TABLEAU` est complet |
| Statuts | Actif 37 826, non actif 2 366, non renseigné 572 : égaux à la v2 |

Ce que le tableau ne dit pas, à écrire dans le rapport :
- **« Autre » (4 001) contient 2 155 distributeurs communautaires, 51 mentors TB et 13 papas champions**, que le
  tableau ne distingue pas ; la plateforme, elle, les distingue après l'import de la v2.
- Les 4 001 « Autre » ne sont donc pas à lire comme « catégorie inconnue ».
- **Le tableau compte chaque agent une fois ; les tableaux de bord de la plateforme comptent un agent dans chacune de ses
  catégories** (47 agents en ont plusieurs) : relais 21 345 contre 21 308, ACCRA 156 contre 155, pères éducateurs 151
  contre 148, mères navigatrices 110 contre 109. À préciser sous chaque figure pour éviter de croire à une erreur.
- 207 districts et 2 159 aires, dont les 3 districts et 367 aires absents du référentiel 2024.

Usage : ce tableau sert de **contrôle de réception de l'import** : une fois la v2 importée, le croisement district ×
aire × catégorie × statut du registre doit lui être égal (aux « Autre » récupérés près).

## 6. La v3 (`base ASC nettoyees format import v3.xlsx`, 20/10/2026, 15 h 45)

Mêmes 40 764 lignes, mêmes `instanceID`, même ordre ; 113 colonnes (deux de plus : `DEPARTEMENT`, `ARRONDISSEMENT`).
Le tableau « ASC par DS, AS, catégorie, statut » du §5 reste valable : district, aire, catégorie et statut n'ont pas bougé.
Classeur à transmettre : `donnees-test/anomalies-base-v3.xlsx` (il remplace celui de la v2).

**Ce que la v3 corrige :**

| Constat de la v2 | v3 |
|---|---|
| Dates de délivrance de CNI sans CNI (10 246) | **0** : 10 425 dates vidées |
| CNI de remplissage restantes (57) | **0** (195 CNI vidées : « Jit 411 », « Kut412 », « Nw32 »…) |
| Téléphones qui n'ont pas 9 chiffres (374) ou sans préfixe 6 ou 2 (52) | **0** (654 corrigés ou vidés ; `a/b` réduit au premier numéro) |
| E-mails invalides (247) | **0** (1 055 passés en minuscules, corrigés ou vidés) |
| Plusieurs fréquences de supervision (17) | **0** |
| Département, arrondissement absents du fichier | **colonnes ajoutées** : département renseigné à 96,9 % (58 valeurs), arrondissement à 88,9 % (348 valeurs) |

**Ce que la v3 ne corrige pas** : tout le reste du §3 bis (année d'enrôlement 2026 pour 35 % des agents, aires inconnues,
catégories rangées sous « Autre », besoins sans module, supervision sans date, doublons de CNI : 302 lignes, etc.).

**Ce qu'elle dégrade :** 199 agents dont « contractualisé » était vide sont passés à « oui », sans que leur contrat
soit plus complet : contractualisés sans organisation 721 → 920, sans date de début 119 → 243, temporaires sans date
de fin 175 → 279. Les 1 778 agents « non contractualisés » portant un contrat restent.

### Département et arrondissement : à ne pas prendre tels quels

- **Le département est souvent contredit par l'arrondissement** : « Yaoundé I » classé dans la Lékié (409 agents), « Yaoundé VII »
  (332), « Yaoundé V » dans la Mefou-et-Afamba (320), « Mokolo » dans le Diamaré (97), « Guider » dans la Bénoué (53)…
  59 arrondissements figurent dans plusieurs départements ; 107 districts sur 207 en ont plusieurs. Ce n'est donc pas
  une correspondance district → département. Au total, 2 065 agents ont un département que leur arrondissement contredit.
- **20 agents** ont un département d'une autre région que leur district (Vina pour le Nord, Mbéré pour l'Est).
- **Orthographes** : « Kadei » (714 agents), « Kupe-Manenguba » (138), « Nyong-et-So » (136) pour Kadey, Koupé-Manengouba,
  Nyong-et-So'o ; arrondissements « Tabati » pour Tibati (363), « Nkong-Zem », « Bourha », « Guémé », « Mouloundou »… :
  71 noms, 3 642 agents.
- 1 245 agents sans département, 4 522 sans arrondissement (2 643 en Extrême-Nord).

**Ce que l'import en fait désormais** (rapprochement sur le référentiel de 58 départements et 360 arrondissements) :
les départements écrits autrement sont reconnus (3 alias) ; « Yaoundé VII » et les chiffres romains jusqu'à VIII sont lus ;
quand le département contredit l'arrondissement, **c'est le département de l'arrondissement qui est retenu** (avertissement
dans le rapport d'import : 2 065 lignes) ; un département d'une autre région est ignoré (20 lignes) ; un nom inconnu partout
est gardé en clair. Résultat attendu : 0 département non reconnu, 32 600 arrondissements rattachés sur 36 242,
3 642 gardés en clair.
**Ce choix donne priorité à l'arrondissement ; la DOSTS doit confirmer, ou fournir la source du département.**

## 7. La v4 (`base ASC nettoyees format import v4.xlsx`, 21/10/2026, 8 h 36)

40 724 lignes (40 de moins que la v3 : 28 portaient une CNI présente sur une autre ligne), 113 colonnes. **Meilleure version
reçue jusqu'ici ; importable.** Classeur à transmettre : `donnees-test/anomalies-base-v4.xlsx` (remplace celui de la v3).

| Constat de la v3 | v4 |
|---|---|
| CNI répétée (302 lignes) | **0** (259 CNI vidées, 40 lignes retirées) |
| Même nom, prénom, naissance (24) | **2** |
| Contrat décrit alors que « contractualisé » vaut non (1 778) | **0** : type, début et fin vidés pour ces agents ; les 199 « oui » ajoutés par la v3 sont revenus à vide |
| Contrats expirés (902) | 665 |
| **Département** : contredit par l'arrondissement (2 065 agents), 20 hors région, 3 orthographes | **Renseigné pour 100 % des agents, 0 inconnu, 0 hors région.** Reste « Maga » classé dans le Mayo-Sava (186 agents ; Maga est dans le Mayo-Danay), que l'import corrige |
| **Arrondissement** : 88,9 % renseigné, 71 noms inconnus, 59 arrondissements dans plusieurs départements | **54,2 % renseigné** (22 055), écrit comme le référentiel (« Yaoundé 1 », « Douala 5 »), 1 seul nom inconnu (« Dikome Balue », 34 agents). La DOSTS n'a gardé que les arrondissements sûrs : 18 669 agents n'en ont plus |

**Inchangé :** année d'enrôlement 2026 pour 35 % des agents (14 314), 5 963 agents dans 367 aires absentes du référentiel 2024
et 236 dans 3 districts absents, naissances au 1er janvier (4 945) ou absentes (2 330), besoin de renforcement sans module
(4 656), supervision sans date (4 204), catégories rangées sous « Autre » (récupérables à l'import pour 2 218 agents ;
« ASC » 739, « Dc », « Mobidist », « Mobilisateur » restent en « Autre »), fréquence « mensuelle » (8 392), organisations
hors liste (644 lignes), commune absente.

**Tableau « ASC par DS, AS, catégorie, statut » (§5)** : il date de la v3 et ne correspond plus à la v4 : 40 agents de moins,
36 cellules et 2 lignes à revoir. À refaire par la DOSTS, ou à remplacer par l'export de la plateforme après import.

Verdict : 35,9 % des agents (14 608) portent encore au moins une anomalie à corriger, contre 39 % pour la v2.

## 8. La v5 (`base ASC nettoyees format import v5.xlsx`, 22/10/2026)

Mêmes 40 724 lignes, mêmes `instanceID`, même ordre, mêmes 113 colonnes que la v4. **Trois colonnes seulement changent.
Importable.** Classeur à transmettre : `donnees-test/anomalies-base-v5.xlsx` (remplace celui de la v4).

| Colonne | Changement v4 → v5 |
|---|---|
| `ANNEE_DENROLEMENT` | **11 271 années « 2026 » vidées** (valeur par défaut de l'outil). Il reste 3 043 enrôlements en 2026, plausibles (3 175 en 2024, 2 193 en 2025). Une cellule « 2020\n » nettoyée. L'ancienneté incohérente avec l'enrôlement passe de 15 649 à 4 528 ; supervisions antérieures à l'enrôlement 794 → 120 |
| `ARRONDISSEMENT` | **3 281 arrondissements ajoutés** (aucun modifié, aucun retiré) : 62,2 % renseignés contre 54,2 %. Foumban, Meiganga, Yagoua, Pitoa, Batouri… |
| `DEPARTEMENT` | **186 agents de Maga corrigés** : Mayo-Sava → Mayo-Danay |

Contrôle sur le référentiel : département reconnu et cohérent pour 100 % des agents (0 remplacé, 0 hors région, 0 inconnu),
**25 039 arrondissements rattachés sur 25 336**, 297 gardés en clair (12 noms : Ngong 75, Mayo-Darlé 38, Ngoyla 34,
Dikome Balue 34, Elak 21, Fokoue 21, Fonfuka 20, Njimom 17, Menji 17, Benakuma 9, Nkor 9, Edzendouan 2), dont 28 agents
(Balikumbat, Babessi) que le référentiel range hors du Ngoketunjia.

**Inchangé :** aires absentes du référentiel (5 963 agents, 367 aires) et districts absents (236), naissances au 1er janvier
(4 945) ou absentes (2 330), besoin de renforcement sans module (4 656), supervision sans date (4 204), catégories sous
« Autre » (2 218 récupérées à l'import ; « ASC » 739, « Dc », « Mobidist », « Mobilisateur » restent en « Autre »),
fréquence « mensuelle » (8 392), organisations hors liste (644), commune absente.

**Lecture du verdict.** La part d'agents à corriger monte (55,4 % contre 35,9 %) uniquement parce que l'année d'enrôlement
vidée est désormais comptée comme absente (14 367 agents). Hors enrôlement : 13 355 agents (32,8 %), en baisse. Mieux vaut
un vide qu'une année fausse ; l'année réelle est à retrouver dans les fiches ODK.

**Arrondissement.** La DOSTS précise que la localisation a porté sur région, district, aire de santé ; les départements sont
arrangés, les communes seulement pour certains agents. L'arrondissement reste facultatif dans l'import : il n'empêche aucune fiche
d'être importée.

**Tableau « ASC par DS, AS, catégorie, statut » (§5)** : district, aire, catégorie, statut inchangés depuis la v4, donc le
constat de la v4 demeure (40 agents d'écart avec le tableau de la v3).

### La v5 corrigée par la plateforme (`donnees-test/base ASC nettoyees format import v5 corrigee.xlsx`)

Fichier d'origine intact ; feuille `instances` à importer, feuille `Corrections` (10 946 lignes : agent, avant, après, motif)
à faire valider par la DOSTS. Seules six colonnes changent, mêmes lignes et même ordre.

- **Arrondissements déduits : 7 030 agents** (62,2 % → 79,5 % renseignés). Contour de l'aire de santé (couche du SIG-ASC)
  croisé avec les contours des arrondissements ; retenu si au moins 90 % de l'aire est dans un même arrondissement et que
  son département est celui du fichier. **Fiabilité mesurée à environ 95 %** sur les 941 aires déjà renseignées par la DOSTS
  (89 % sans les deux garde-fous). Les écarts viennent des arrondissements récents (Ngong, Elak, Hina…) absents du
  référentiel, que la couche rattache à l'arrondissement d'origine. Pas de déduction par le district seul : 5 332 des
  agents vides sont dans des districts où une seule aire est renseignée, ce serait deviner.
- **Orthographes alignées sur le référentiel : 3 916 agents** (accents et traits d'union : Méri, Tokombéré, Kaélé, Garoua
  Boulaï…, et Dikome Balue → Dikoume-Balue, Mayo-Darlé → Mayo-Darley, Ngoyla → Ngoila, Edzendouan → Edzendoum, Akom 2 →
  Akom II).
- **Espaces parasites retirés** : Org unit 4 189, formation sanitaire 1 243, localité 184, aire de santé 138, nom 2.
- Après correction, l'import rattache 32 177 arrondissements au référentiel et en garde 189 en clair (8 noms : Ngong 75,
  Elak 21, Fokoue 21, Fonfuka 20, Njimom 17, Menji 17, Benakuma 9, Nkor 9).
- **Non corrigeable sans la DOSTS** : années d'enrôlement manquantes, naissances, aires et districts hors référentiel,
  9 167 arrondissements restants (aires absentes de la couche ou trop partagées), commune.

### La liste du Dr Wasnyo chargée au référentiel (« Classification des aires de santé - FINAL.xlsx », 28/10/2026)

Sa liste (1 922 aires, 215 districts écrits, commune et classification Rural / Semi-urbain / Urbain pour chaque aire, 174
corrections de noms ou de districts) est appliquée au référentiel par `tools/geo/appliquer-liste-dosts.py` : 78 aires
renommées ou déplacées, 38 déplacées d'après la liste, 6 districts ajoutés (Mayo-Baleo, Nkolafamba, Ngambé-Tikar, Makak,
Kai-kai, Kumba) ; **211 districts, 1 922 aires**, les codes du shapefile sont conservés. Ses doubles orthographes
(Garoua I / 1, Eyumodjock / Eyumojock, Nkolafamaba / Nkolafamba…) sont fusionnées.

À l'import : la commune de l'aire est reprise pour les agents sans commune ; une aire dont le district a changé reste reconnue
quand son nom est unique dans la région (avertissement « rattachée au district… »), car la base de la DOSTS suit encore par
endroits l'ancien découpage (626 agents).

**Effet sur la v5 corrigée** : agents rattachés (district et aire) 34 540 → **35 342** (86,8 %) ; aires inconnues 367 → **327**
(5 963 → 5 237 agents) ; districts inconnus 3 → 1 (Niete, 145 agents) ; commune obtenue pour 35 487 agents (87 %, la base n'en
avait aucune). Les 327 aires restantes sont absentes de toutes les sources : tableau à renvoyer à la DOSTS,
`donnees-test/aires-et-districts-a-confirmer-DOSTS.xlsx` (trié par nombre d'agents, avec l'aire proche quand il y en a une).
Le fichier du Dr Wasnyo ne vient pas de notre registre : sa liste est celle de la DOSTS.

### Réponse de la DOSTS au tableau des aires à confirmer (29/10/2026)

Le tableau renvoyé (`aires-et-districts-a-confirmer-DOSTS - corrigé.xlsx`) répond à 312 lignes sur 327 (5 116 agents sur 5 237),
d'après la note de service qui fixe les aires par district. Appliqué par `tools/geo/appliquer-retour-dosts.py` (idempotent) :
**317 aires et 3 districts ajoutés** (Mokong, Gawar, Niete avec ses 6 aires) ; 214 districts, 2 239 aires.

**Deuxième version de la réponse (29/10)** : les 15 lignes restantes sont remplies (propositions d'après la note de service, à confirmer par la DOSTS). Après application : 214 districts, 2 251 aires ; **40 703 agents sur 40 724 rattachés (99,95 %)**. Restent 2 aires (21 agents) : « Bonis-Nkolbikon » (deux aires collées dans la base, non séparables) et « Ouesso » (ville du Congo, non rattachée).

**Effet sur la v5 corrigée** : agents rattachés (district et aire) 35 342 → **40 579 sur 40 724 (99,6 %)** ; districts inconnus 1 → 0 ;
aires inconnues 327 → **17 (145 agents)** ; commune obtenue pour 38 031 agents (93,4 %).

**Ce qui reste incomplet dans leur réponse :**
- **Classification** (rural / semi-urbain / urbain) : renseignée pour 1 seule des 317 aires nouvelles. Elle reste vide pour les autres.
- **Commune** : 146 réponses ; pour la plupart des autres la DOSTS écrit « Commune à préciser parmi : A, B, C ». Comme on ne peut pas
  choisir, la commune reste vide pour ces aires (elle sera reprise du fichier si l'agent en porte une).
- **17 aires, 145 agents**, absentes de la note de service (Ndjole 2 à Yoko 25, Bonis-Nkolbikon à Bertoua 19, Zamay Publique à Mokolo 16,
  Ndele à Ayos 14, Guinadji Founangueo à Bogo 13, plusieurs aires du district de Makary…).
- « Nyasoso » (10 agents) : la réponse donne « Nyassosso (Tombel) » comme déjà connue ; l'écriture diffère d'une lettre.

