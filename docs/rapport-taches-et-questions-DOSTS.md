# Rapport d'avancement et questions à la DOSTS

Arrêté au 08/10/2026, sur la branche `dev`. Mis à jour après les réponses de la DOSTS (03/10), la réception du shapefile des aires de santé (05/10), la réunion sur le formulaire (07/10), ses compléments et la mise en service sur le serveur de test (08/10). ✔ fait · ◐ partiel · ✖ à faire.

## 1. Retours de la réunion du 02/10/2026

| # | Demande | État | Détail |
|---|---|:-:|---|
| 1 | Titre de la connexion « Liste Maîtresse des agents de santé communautaire » | ✔ | FR et EN |
| 2 | Nombre d'agents affiché dynamique et vrai | ✔ | `GET /public/stats`. Les anciens « 31 887 ASC » et « 10 Régions » étaient écrits en dur. Le compteur inclut les fiches non encore validées : à confirmer en réunion hebdomadaire (question 9) |
| 3 | Retirer la bannière CHAI | ✔ | |
| 4 | Logos de la connexion | ✔ | Mains en haut à gauche, armoiries MINSANTE en bas à gauche, CSU/MINSANTE à droite. Le logo « Carte sanitaire du Cameroun » reçu n'est pas utilisé (prévu pour le module géospatial ?) |
| 5 | Thème = jaune de la main du bas | ✔ | `#eeab14`, texte foncé dessus (contraste AA). Icônes PWA et favicon refaits |
| 6 | Pyramide des profils du manuel de gouvernance | ◐ | Rôles, permissions et **chaîne de validation à 3 étapes** (district, région, DOSTS), confirmée obligatoire par la DOSTS le 03/10/2026, construits et vérifiés avec de vrais comptes (`docs/pyramide-profils-manuel-gouvernance.md`). **Manquent** : relances et notifications (canal à choisir), circuit de demande de comptes. À trancher en réunion hebdomadaire : destination d'un rejet (questions 29 à 32) |
| 7 | Arrondissements, districts et aires dans le référentiel | ✔ | 360 arrondissements rattachés aux 58 départements ; **205 districts de santé et 1 922 aires de santé** chargés depuis le shapefile de la DOSTS reçu le 05/10 (district rattaché à sa région, aire à son district). Référence **en attendant la MFL** (Vidal contacte Fassi), qui devra les rapprocher ; codes non uniques à corriger (questions 33 à 35) |
| 8 | Représentation géospatiale des aires de santé | ◐ | Cartes thématiques aux **cinq niveaux** : région, département, arrondissement, **district (205 polygones) et aire de santé (1 922 polygones)**, issus du shapefile de la DOSTS. **Reste** : le module d'analyse géospatiale complet (WebGIS de Dr Wasnyo, couches, indicateurs) et les statistiques par aire, qui supposent que les fiches soient rattachées à une aire |
| 9 | Formulaire modifiable (ajouter, retirer, éditer des champs) | ✔ | **Construit les 08/10/2026** (voir `docs/formulaire-modifiable.md`) : l'administrateur **ajoute** des champs (7 types, listes, obligatoire, unique, conditions, reporting) et **règle** les champs d'origine (libellé, aide, obligatoire, masquage, liste de valeurs ; 3 champs protégés), sans développeur ; toutes les versions sont conservées, les données d'un champ désactivé aussi. **La liste des 18 organisations contractuelles est en place**, « Autres » exigeant une précision. **Reste** : droits par profil sur un champ, libellés réglés sur la fiche détaillée, colonnes d'import. Questions 40 à 42 |
| 10 | Droits d'édition selon le périmètre | ✔ | Lecture, création, modification, **chaque étape de la chaîne de validation**, statistiques, synchro hors ligne. Vérifié avec de vrais comptes bornés. **Reste** : la fusion de doublons n'est pas encore bornée |
| 11 | « ASCp » → « ASC » | ✔ | Toute l'interface française ; la catégorie « ASCp » est conservée |

## 2. Reste à faire sur le périmètre initial du cahier des charges

| Chantier | État | Remarque |
|---|:-:|---|
| Registre, RBAC, workflow de demandes, référentiel, audit, i18n FR/EN, responsive | ✔ | |
| Mode hors ligne (S14) | ✔ | Fusionné, testé, corrigé (cascade géographique, saisies concurrentes, détection réseau) |
| Tableaux de bord analytiques (S17) | ◐ | 6 indicateurs sur 16 ; export des indicateurs |
| **Import en masse des agents (CSV / Excel)** | ◐ | **Outil construit et testé le 08/10/2026** (voir `docs/import-agents.md`) : fichiers .csv et .xlsx, simulation avant écriture, rejouable sans doublon, rapport de rejets. Décisions du 08/10 intégrées (agents importés validés, administrateur seul, tolérance). **Reste** : l'éprouver sur le fichier réel de la DOSTS, et y ajouter ce que ce fichier contient d'autre (contrat, formations) |
| **Export croisé** catégorie × statut × aire de santé… | ✖ | Demandé par Dr Wasnyo |
| Export GPS dépersonnalisé par aire de santé | ✖ | Après accord sur la politique de partage |
| Module « Analyse géospatiale » (WebGIS de Dr Wasnyo) | ◐ | Polygones des aires et des districts **reçus et intégrés** aux cartes ; reste l'intégration du WebGIS, qui dépend de son code |
| Reprise des ~31 887 agents + synchro MFL (S16) | ✖ | Fichier test annoncé (version finale à réimporter) ; Vidal contacte Fassi pour les éléments MFL manquants |
| Interopérabilité FHIR / OpenHIM (S15), DHIS2 / ISS (S18) | ✖ | Cadrage dans `docs/interoperabilite-MFL-S16-S18.md` |
| Authentification multifacteur | ✖ | « Recommandée » (§8) |
| Migration de référence de la base (T5) | ✖ | **Bloque la mise en production.** Le serveur de test crée son schéma automatiquement au démarrage ; une production exige une migration de référence rejouable. Les évolutions récentes (import, formulaire, identifiants) sont déjà écrites sous forme de migrations, prêtes pour cette étape |
| Tests de charge (2 s pour 95 % des requêtes, 500 utilisateurs, 30-40 000 fiches) | ✖ | Aucun test à cette échelle |
| Déploiement sur le serveur du MINSANTE | ◐ | **Serveur de test : mise à jour automatique à chaque envoi sur `dev`** (schéma, droits, menu, géographie à 205 districts et 1 922 aires, liste des organisations, reprises de données), vérifiée sur une base vierge le 08/10/2026. Serveur du MINSANTE : à faire avec la Cellule informatique (mise en relation par la DOSTS, pas encore faite) |
| Doublons bornés au périmètre | ✖ | |
| Hors développement : manuels et SOP, pilote, politique de partage des données, maintenance | ✖ | À rattacher à l'équipe projet |

## 3. Chantiers dimensionnés

| Chantier | Contenu | Taille |
|---|---|:-:|
| ~~Chaîne de validation~~ | **Fait le 03/10/2026** | — |
| Relances et notifications | Planificateur, canal de notification, messages FR/EN | M |
| Circuit de demande de comptes | Demande hiérarchique, délai, traçabilité | S |
| ~~Formulaire modifiable~~ | **Fait les 08/10/2026** : champs personnalisés, réglage des champs de base, listes de valeurs dont les organisations, versions, reporting. Reste : droits par profil (masquage dans l'API), libellés sur la fiche détaillée, import et export croisé | S |
| ~~Import en masse~~ | **Fait le 08/10/2026** pour l'identité, la localisation, la catégorie et le statut ; reste à étendre aux autres sections selon le fichier reçu | S |
| Module géospatial | Intégration du WebGIS, couches, indicateurs, charte | M à L (selon le code remis) |
| Synchro MFL | Client OpenHIM, rapprochement des localités et FOSA, reprise incrémentale | M |
| Migration de référence + tests de charge | Génération contre une base vierge, scénarios de charge | S + M |

## 4. Réponses reçues de la DOSTS (03/10/2026)

| Question | Réponse | Conséquence |
|---|---|---|
| 1. Chaîne de validation | Obligatoire pour chaque fiche : **enregistrement au district, confirmation à la région, validation à la DOSTS** | **Construite et vérifiée** (voir §1, ligne 6). Restent à trancher : rejet vers l'auteur ou l'étape précédente, relances (questions 29 à 32) |
| 14. Fichier des ~31 887 agents | En cours de nettoyage ; **une version test est disponible**, la version finale sera à **réimporter** | L'import doit être rejouable sans doublon (rapprochement par clé, mode mise à jour) |
| 12. Accès MFL | **Vidal** contacte Fassi si des éléments manquent | Pas de blocage de mon côté pour l'instant |
| 13. Polygones des aires de santé | **Shapefile `AIRE_SANTE_2024` reçu le 05/10/2026** : 1 922 aires, 205 districts, WGS 84, avec les codes district, arrondissement (type INS « 08 05 02 ») et région | **Intégré** : référentiel (districts et aires) et cartes. Reste à lever les ambiguïtés de codes (questions 33 à 35) |
| 2 à 10, 17 à 19 (rôles, responsabilités, circuits) | Se référer au cadre de gouvernance ; le reste sera traité aux **réunions hebdomadaires** (jour et heure à communiquer à la DOSTS) | Questions conservées plus bas, à porter en réunion |
| 23. Serveur du MINSANTE | Mise en relation avec la **Cellule informatique**, avec qui nous déployons | À planifier avec la CI |

### 4 bis. Réunion du 07/10/2026 : formulaire modifiable

Présidence Dr Sonfack, rapporteur M. Metouke ; compte rendu reçu. Les huit questions posées ont reçu une réponse.

| Question | Décision | Conséquence pour le développement |
|---|---|---|
| 1. Qui modifie ? | **Seul l'administrateur**, c'est-à-dire le compte **Super-administrateur de la DOSTS**, et non le Secrétariat technique | Nouvelle permission de gestion du formulaire, donnée au seul profil Gestionnaire national (DOSTS) |
| 2. Quelles modifications ? | **Toutes, sans développeur** : l'administrateur doit être totalement autonome | Constructeur de formulaire complet (champs, listes, obligatoire, unique, ordre, conditions, droits par profil) ; nos propositions restent soumises à validation |
| 3. Champs verrouillés | **Notre proposition est retenue (08/10/2026)** : identifiant national, nom et prénom, catégorie et statut, localisation géographique, champs de validation. **Suppression réservée à l'administrateur.** Aucun champ n'est verrouillé dans la MFL | Ces champs sont protégés dans le constructeur de formulaire |
| 4. Champ retiré | **Jamais de suppression définitive** : données conservées, consultables dans le journal d'audit | Un champ retiré est désactivé, pas détruit |
| 5. Historique | **Toutes les versions** du formulaire sont conservées (principe déjà dans le manuel) | Table de versions du formulaire |
| 6. Prise d'effet | **Immédiate** après validation, sans date d'effet | Pas de planification ; les utilisateurs hors ligne reprennent le nouveau formulaire à la synchronisation |
| 7. Reporting | Un champ ajouté doit pouvoir alimenter le reporting. Solution retenue : **à la création, un indicateur précise s'il est destiné au reporting** | Case « destiné au reporting » à la création de chaque champ |
| 8. Première version | **Organisations contractuelles** : liste prédéfinie + option « Autre à préciser » (champ libre écarté). **Logique conditionnelle** : certains champs dépendent du type de contrat. **Renforcement des capacités et recyclages** : non planifiés dans la plateforme, **enregistrés dans la fiche** (date et module), « à la manière d'un CV ». **Précisé le 08/10** : pas de seuil ni de planification ; la formation reçue est renseignée, avec son année de référence, par la personne habilitée selon le cahier des charges ; cela se gère sur le terrain, la plateforme ne fait qu'enregistrer | Voir ci-dessous |

Points divers : l'onglet historique de chaque fiche existe déjà ; les tests d'accès sont concluants à ce stade ; l'affichage sur tablette reste à tester côté DOSTS.

**Liste prédéfinie des organisations contractuelles** (reçue le 08/10/2026, 18 entrées) : Plan International Cameroon · NAFI · KASAFRO · GTR / RTG SIDA · RISE (paludisme) · SHUDASER · HEDECS · Jhpiego · Reach Out Cameroon · NOLFOWOP · Hope for a Better Future · Positive Vision · Fonds mondial · UHC (Couverture santé universelle) · Medicine for Humanity · EGPAF · SAMARIYA · Autres (à préciser). **Posée le 08/10** sur le champ « Organisation signataire », à la place du texte libre.

**Vérifié dans le code (08/10)** : la fiche enregistre déjà chaque module de formation validé avec son **année** (parcours de formation), et chaque activité avec sa **période** ; aucune planification n'existe, ce qui est conforme. **Écart à confirmer** : le compte rendu dit « date et module », la fiche ne garde que l'**année** de validation (conforme au cahier des charges). Passer à une date complète est une petite modification, à faire si la DOSTS la veut.

### Actions de notre côté

- **Communiquer à la DOSTS le jour et l'heure** retenus pour la réunion hebdomadaire (elle les attend toujours).
- **Demander la version test** du fichier des agents et son format (colonnes, encodage, présence du GPS) : l'outil d'import est prêt, il ne manque que ce fichier pour le tester en vrai. **Demander aussi qu'il porte un identifiant (matricule) par agent**, conservé dans la version finale.
- **Confirmer à la DOSTS la réception du shapefile** et lui poser les questions 33 à 35 (codes en double, districts à cheval, entités « à statuer »). Demander l'autorisation de réutilisation si elle n'est pas implicite.
- **Demander la mise en relation avec la Cellule informatique** (contact, serveur, accès) pour planifier le déploiement.
- **Dire à la DOSTS** si une date complète de formation est souhaitée à la place de l'année (écart signalé au §4 bis).
- **Reconnexion** : les permissions étant lues à la connexion, les utilisateurs déjà connectés doivent se reconnecter pour voir les boutons de la chaîne de validation, l'import des agents et le formulaire de la fiche.

### Synchronisation MFL : client livré, accès à obtenir

Le client de la MFL est codé et éprouvé sur un simulateur reproduisant le manuel de Fassi. Pour l'essayer sur la
vraie MFL, il me faut (détail dans `docs/mfl-tests-reels.md`) :

1. l'**adresse de l'OpenHIM** (recette de préférence) ;
2. des **identifiants OpenHIM** et des **identifiants MFL** de niveau Central, lecture seule suffisante ;
3. la **joignabilité réseau** : l'OpenHIM est-il accessible depuis Internet, ou faut-il autoriser l'adresse du serveur de test / un VPN ? ;
4. le **certificat TLS** (public, ou certificat racine du MINSANTE) ;
5. **un échantillon réel** de l'export DHIS2 et FHIR (quelques dizaines de FOSA) pour confirmer le niveau de chaque unité de la hiérarchie et les identifiants d'attributs ;
6. un **contact chez Fassi**, par M. Metouke.

Deux décisions à prendre : que faire des FOSA non validées, non fonctionnelles ou illégales de la MFL (par défaut : les non validées sont ignorées ; les autres restent proposées et sont signalées), et la synchronisation doit-elle être planifiée ou lancée à la demande ?

### Ce qui me débloque encore, par ordre de priorité

1. **Fichier des ~31 887 agents (version test)** : à envoyer dès que possible. **L'outil d'import est prêt** ; il me faut le fichier pour l'éprouver, avec la clé qui identifie un agent d'une version à l'autre (question 36), la date de gel et la présence ou non du GPS. Le choix « validés » est fait (question 37) : test en brouillons, fichier final validé.
2. **Accès MFL** : adresse de l'OpenHIM, identifiants OpenHIM et MFL de niveau central, réseau, certificat, échantillon d'export, contact chez Fassi (voir plus haut). Le client est prêt et éprouvé sur simulateur ; sans ces accès, pas d'essai sur la vraie MFL.
3. **Cellule informatique** : un contact, le système du serveur, Docker autorisé ou non, l'accès pour déployer et les sauvegardes. Sans cela, pas de déploiement final.
4. **Chaîne de validation, points de détail** : destination d'un rejet et qui agit si le district reste inactif (questions 2 et 29 à 32). Cela ne bloque plus le code, mais fixe le comportement définitif.
5. ~~**Formulaire modifiable**~~ **Construit le 08/10/2026** (§4 bis). Plus rien n'est attendu de la DOSTS ; restent les questions 40 à 42 pour les réunions hebdomadaires.

*Tranché le 03/10/2026* : la chaîne en trois étapes est obligatoire pour chaque fiche.

### 4 ter. Réunion du 09/10/2026

| Point du compte rendu | Suite donnée |
|---|---|
| Menu « Formulaire de la fiche » | Renommé **« Outil de collecte »** |
| Chef d'aire : autorité habilitée à enregistrer un ASC ; à défaut, le chef de district | Conforme à la matrice des droits en place : le profil district peut créer et modifier. Le droit est permanent, sans notion d'indisponibilité |
| Communes dans le référentiel, adossées aux arrondissements mais pas toujours | **Livré** : niveau « Commune » rattachable à un arrondissement ou à un département, saisie, import et fiche détaillée. **Référentiel vide** : voir la question ci-dessous |
| Inversion des deux logos de gauche | **Faite** sur toutes les pages |
| Images des graphiques et indicateurs avant le mercredi 21/10 | **Script de capture prêt** (une image par graphique et par carte). **Les 16 indicateurs de la spécification du 14/09 sont maintenant livrés.** Les images actuelles reposent sur des données de test : à refaire sur des données réelles |
| Réunion en ligne du 21/10 | Consolidation du rapport préliminaire |
| WebGIS du Dr Yves Wasnyo | Concertation à engager ; accès à la plateforme imbriquée réservé aux utilisateurs de la LMASC (voir `docs/integration-webgis-wasnyo.md` quand il sera rédigé) |

**Points du compte rendu officiel (reçu le 11/10/2026) en plus du résumé initial**

| Point | Suite |
|---|---|
| Photo d'ASC en activité à gauche de la page d'accueil ; logo du MINSANTE en haut de toutes les pages | Logo : en place. **Photo : à faire, il faut l'image** (celle du document du forum, recadrée) |
| Base d'environ **44 000 enregistrements** à nettoyer (semaine du 12/10), puis à charger ; prudence sur les homonymes | Outil d'import prêt (simulation, rapport créés / mis à jour / rejetés). Il faut le fichier nettoyé ; la clé d'identification d'un agent d'une version à l'autre reste à fixer (question 36). *Le chiffre de 31 887 agents avancé jusqu'ici est remplacé par 44 000* |
| Création des accès par le chef d'aire (cadre de gouvernance) ; harmoniser les documents | À trancher : aujourd'hui seuls l'administrateur système et le gestionnaire national créent les comptes. Un circuit de demande ou de création par le chef d'aire dans son périmètre est à spécifier (POS-05) |
| Ajouter des champs plutôt que modifier les existants | Conforme à l'outil de collecte : champs de base verrouillés, ajout libre. Géolocalisation du domicile et FOSA de rattachement : déjà au formulaire |
| Tablette et mode hors connexion à vérifier avant l'atelier d'implantation | Socle PWA livré, **à valider sur appareils** |
| Présenter la plateforme du niveau le plus bas au plus élevé | Démonstration à préparer par profil (ASC, district, région, national) |
| Rapport : chaque indicateur avec capture et commentaire | Captures générées ; les commentaires restent à rédiger après le choix des indicateurs clés par le groupe de travail |
| Module géospatial intégré : section dédiée, passerelle API, charte harmonisée, accès réservé aux utilisateurs connectés | Note d'intégration à rédiger ; réalisable (confirmé par l'équipe technique) |
| **MFL** | **La MFL est livrée ; son interopérabilité est possible dès maintenant** (Dr Sonfack, 11/10). Seule manque la liste des FOSA avec identifiant MFL, après la mise à jour de la carte sanitaire. Il reste à demander à M. Metouke : URL de l'OpenHIM, identifiants OpenHIM et MFL de niveau central, environnement de recette |

**Tableaux de bord : règles retenues faute de précision, à confirmer** : (a) un module de formation est « complété » dès qu'une validation existe pour l'agent ; (b) un agent est supervisé régulièrement si sa dernière supervision est plus récente que le délai de sa fréquence (trimestrielle : 3 mois, semestrielle : 6, annuelle : 12), trimestrielle par défaut ; (c) la « maladie » des indicateurs 15 et 16 est le libellé de l'activité saisie, il faudrait une liste fermée de maladies ; (d) quels sont les quatre équipements et les quatre intrants traceurs pour les indicateurs 12 et 13 ? (e) le contrat « arrive à échéance » si sa fin est dans les 90 jours à venir.

**Nouvelles questions pour la DOSTS** : (1) fournir la **liste officielle des communes** (code, nom, arrondissement ou département de rattachement) ; (2) confirmer la règle : une commune appartient-elle à un seul arrondissement, ou peut-elle en couvrir plusieurs ? (3) les filtres et indicateurs doivent-ils pouvoir se décliner par commune ?

## 5. Questions encore ouvertes

Les questions 2 à 10 et 17 à 19 sont à porter aux réunions hebdomadaires ; elles ne bloquent
plus rien aujourd'hui. Ce qui bloque encore : le **format du jeu test** (question 14), les
**polygones** (13) et l'**accès à la Cellule informatique** (23). La question 1 est **tranchée**.
Les questions 29 à 32 (chaîne), 33 à 35 (shapefile) et 36 à 39 (import), nées de la mise en œuvre, sont à porter à la première réunion.

### Gouvernance et profils
1. ~~**Chaîne de validation**~~ **Répondu le 03/10/2026** : enregistrement au district, confirmation à la région, validation à la DOSTS, pour chaque fiche. Reste à préciser si cela vaut aussi pour la modification et la désactivation (aujourd'hui, une fiche validée n'est modifiée que par demande examinée).
2. **Étape sautée** : si le district n'existe pas ou n'agit pas, qui peut valider à sa place ? *(Aujourd'hui, aucune étape ne peut être sautée, même par le gestionnaire national.)*
3. **Équipe cadre de district** : peut-elle créer, modifier et fusionner directement des fiches, ou seulement approuver (tableau 2) ? *(Choix actuel : elle garde ces droits, faute de contre-indication.)*
4. **Point focal régional** : absent du tableau 2 mais décrit au §2.3.2. Est-ce un profil officiel ? Quels droits exacts ?
5. **Cinq ou six profils** : le texte en annonce cinq, le tableau en liste six. Lequel fait foi ?
6. **Contributeur** : peut-il modifier directement une fiche non validée de son aire, ou tout passe-t-il par soumission ? *(Choix actuel : il crée, modifie et soumet ; il ne modifie plus la fiche pendant son examen.)*
7. **Utilisateur en lecture** : quels « paramètres définis par l'administrateur » (quels indicateurs, quelle ventilation) ?
8. **Relances** (POS-01, 10 jours ouvrables ; POS-02, 30 jours) : par quel canal notifier (courriel, SMS, dans la plateforme) ? Les adresses sont-elles disponibles ?
9. **Compteur public** : doit-il compter toutes les fiches, ou seulement les fiches validées ? Les décédés ?
10. **Création de comptes** (POS-05) : par quel moyen les responsables hiérarchiques adressent-ils leur demande (formulaire dans la plateforme, courriel) ?

### Chaîne de validation : points à trancher *(nés de la mise en œuvre)*
29. **Destination d'un rejet** : la fiche rejetée retourne-t-elle à son auteur (choix actuel) ou à l'étape précédente (la région rejette vers le district, la DOSTS vers la région) ? Après correction, repart-elle du district (choix actuel) ou revient-elle directement à l'étape qui l'avait rejetée ?
30. **Fiche déjà validée** : doit-on pouvoir la rejeter ou la rouvrir (c'était possible avant la chaîne), ou la suite passe-t-elle uniquement par la demande de modification (choix actuel) ?
31. **Création par le district ou la région** : une fiche créée directement par l'équipe cadre de district doit-elle aussi passer par l'étape « soumettre » et « enregistrer », ou son enregistrement vaut-il soumission ?
32. **Délais** : quel délai par étape (POS-01 : 10 jours ouvrables pour le district) et qui est relancé en cas de dépassement ? Les relances ne sont pas construites tant que le canal (question 8) n'est pas connu.

### Données et géographie *(bloquent S16)*
11. **Arrondissement et commune** : même entité ? Faut-il retenir les 360 arrondissements du fichier de limites, ou la liste officielle de la MFL ? *(Le shapefile des aires contient aussi 360 arrondissements avec des codes de type INS, « 08 05 02 », mais 52 libellés diffèrent du fichier de limites, ainsi que 3 départements : orthographe ou découpage ? Ces codes sont-ils les codes INS officiels ?)*
12. **Districts et aires de santé** : peut-on obtenir l'export de la MFL (ou un accès à l'OpenHIM et un compte de niveau central) et un environnement de recette ?
13. ~~**Polygones des aires de santé et des districts**~~ **Reçus le 05/10/2026** (shapefile WGS 84). Reste l'autorisation de réutilisation, et de savoir si Dr Wasnyo en détient une version plus récente (le fichier est daté de 2024, modifié en août 2025).
14. **Jeu des ~31 887 agents** : qui en est propriétaire, quel format et quelles colonnes, à quelle date est-il figé, contient-il le GPS du domicile ? *(L'outil lit .csv et .xlsx, reconnaît les colonnes par leur intitulé, et a besoin d'une colonne qui identifie chaque agent d'une version à l'autre : question 36.)*
15. **Identifiant national de l'ASC** : quelle règle de génération paramétrable (format, année, séquence), et quel lien avec le NIU ou l'identifiant unique de terrain ? *(État actuel : code généré à la création, `ASC-<année>-<numéro sur 6 chiffres>`, jamais saisi ni importé ; préfixe corrigé le 08/10/2026, il disait « ASCP », qui est une catégorie d'agent. La règle n'est pas encore paramétrable : format, année et séquence sont fixes.)*
16. **Quartier** : doit-il devenir un référentiel, ou rester un texte libre ?
33. **Codes en double dans le shapefile** : 8 districts créés par scission reprennent le code de leur district d'origine (ex. `BLL` pour Belel et Ngaoundéré Rural, `NKA` pour Nkambe et Misaje), et 14 aires partagent un code (ex. `10DJM04` porté par 5 aires de Mintom). Faut-il une correction de la source ? En attendant, la plateforme les distingue par le nom.
34. **Districts à cheval** : Mora (Mayo-Sava) et Waza (Logone-et-Chari) partagent un code, et Bamusso apparaît sous deux codes. Un district peut-il s'étendre sur deux départements ? Nous le rattachons à sa région.
35. **Entités « à statuer »** : la colonne `A_statuer` signale quatre cas (DS Njikwa, Île Hina, DS Mourtouwa, « Découpage »), et l'aire Bassa porte un code de la région Sud-Ouest tout en étant classée Nord-Ouest. Quelle est la situation officielle de ces entités ?

### Formulaire modifiable *(répondu le 07/10 et le 08/10/2026, voir §4 bis)*
17. ~~**Qui** modifie le formulaire et selon quelle procédure (POS-04 : demande écrite, approbation du comité de pilotage) ? Un historique des versions du formulaire est-il exigé ?~~ **Répondu** : Super-administrateur DOSTS seul ; historique de toutes les versions.
18. ~~**Quoi** : ajout et retrait de champs, listes de valeurs, caractère obligatoire ou unique, droits d'accès par champ ? Que devient une fiche existante quand un champ est retiré ?~~ **Répondu** : toutes les modifications sans développeur ; données jamais supprimées. Reste la liste des champs verrouillés.
19. ~~**Questions ouvertes du cahier des charges** : liste des organisations contractuelles, seuil de renforcement des capacités, logique conditionnelle des champs de contrat, timing du recyclage, année des activités.~~ **Répondu** : liste des organisations reçue (18) ; logique conditionnelle sur le type de contrat ; formations enregistrées dans la fiche et non planifiées. Le seuil de renforcement des capacités et l'année de référence ne sont pas des paramètres : la formation reçue est simplement renseignée (08/10).

### Interopérabilité
20. **MFL** : quel identifiant fait foi pour une FOSA ? Peut-on écrire dans la MFL ou seulement lire ? Les suppressions et suspensions apparaissent-elles dans l'export incrémental ?
21. **DHIS2 et ISS** : quelles données, dans quel sens, à quelle fréquence ? Existe-t-il une instance de test ? Un profil FHIR national est-il imposé (version, guide d'implémentation) ?
22. **OpenHIM** : qui crée le client et les canaux, et à quelle échéance ?

### Hébergement et exploitation
23. **Serveur du MINSANTE** : système, Docker autorisé ou non, adresse, certificat, accès distant pour le déploiement, sauvegardes, qui exploite ?
24. **Sécurité** : l'authentification multifacteur est-elle exigée, et quelle politique de mots de passe ?
25. **Charge** : disposera-t-on d'un environnement proche de la production pour les tests de charge ?

### Partage des données et géospatial
26. **Coordonnées GPS pour Dr Wasnyo** : le comité de pilotage a-t-il autorisé le transfert (POS-06) ? Quelle version : agrégée, ou points dépersonnalisés par aire de santé ?
27. **WebGIS** : sa technologie, ses indicateurs et sa fréquence d'actualisation ; qui valide la présentation finale ?

### Charte
28. **Typographie officielle** et charte graphique complète du Ministère ? Que faire du logo « Carte sanitaire du Cameroun » ?

### Import en masse *(nées de la mise en œuvre, 08/10/2026)*
36. ~~**Clé d'une ligne**~~ **Proposition retenue le 08/10/2026** : une colonne **matricule** stable dans le fichier source (la plus sûre), à défaut la CNI, à défaut le trio **nom, prénom, date de naissance** (clé de secours déjà construite : un seul agent correspond → c'est lui ; plusieurs → la ligne est rejetée, on ne devine pas). **À demander à la DOSTS** : que le fichier nettoyé porte un identifiant par agent, et que la version finale le conserve.
37. ~~**Statut des agents importés**~~ **Répondu le 08/10/2026 : validés.** L'import propose donc l'option « marquer les fiches comme validées » (droit de validation finale requis, tracée au journal d'audit, action VALIDATION). **Consigne** : importer le fichier **test sans cette option** (brouillons, réimportables), et le **fichier final avec** ; une fiche validée n'est plus modifiée par un import, seulement par demande de modification.
38. ~~**Qui importe**~~ **Répondu le 08/10/2026 : l'administrateur seul** (Gestionnaire national). Inchangé.
39. ~~**Valeurs non reconnues**~~ **Répondu le 08/10/2026 : la tolérance convient.** Un district ou une aire absent du référentiel est conservé avec un avertissement ; une région non reconnue rejette la ligne.

### Formulaire modifiable *(nées de la mise en œuvre, 08/10/2026)*
40. **Champs personnalisés sur une fiche validée** : ils s'y renseignent aujourd'hui **directement**, avec trace au journal d'audit, sans demande de modification — sinon un champ ajouté après la reprise des agents validés ne pourrait jamais être rempli. Cette règle convient-elle, ou certains champs doivent-ils passer par une demande ?
41. **Droits par profil** : « limiter la consultation ou la modification d'un champ à certains profils » est prévu mais pas encore construit (il faut masquer la valeur dans toutes les réponses de l'API). Est-ce prioritaire pour la première mise en service ?
42. ~~**Champs de base**~~ **Fait le 08/10/2026** : l'administrateur règle les champs existants (libellé, aide, obligatoire, masquage, liste de valeurs) ; l'organisation signataire est devenue la liste de 18 organisations. Restent à confirmer : les listes de valeurs fixées par la base (sexe, niveau scolaire, type de contrat…) ne changent pas, seulement leur libellé, leur caractère obligatoire et leur masquage.
