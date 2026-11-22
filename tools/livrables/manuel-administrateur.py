"""Génère le manuel de l'administrateur (livrable D4, version provisoire avant pilote).

Usage :  python tools/livrables/manuel-administrateur.py [sortie.docx]
Défaut : docs/livrables/D4-manuel-administrateur.docx
Dépendance : pip install python-docx
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from _docx import Livrable  # noqa: E402

RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SORTIE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(RACINE, 'docs', 'livrables', 'D4-manuel-administrateur.docx')
os.makedirs(os.path.dirname(SORTIE), exist_ok=True)
DC = 'docker compose -f docker-compose.production.yml'

L = Livrable(
    "Manuel de l'administrateur",
    'Installation, configuration, comptes, sauvegarde et restauration, supervision, reprise sur incident',
    'LMASC-D4-ADM', 'Version 0.12 (provisoire, avant pilote) — 22/11/2026',
    'Projet — à valider par la DOSTS et la cellule informatique du MINSANTE',
)
L.sommaire()

# ---------------------------------------------------------------------------
L.h1('1. Objet et public')
L.p("Ce manuel s'adresse aux personnes qui installent, exploitent et font vivre la plateforme LMASC (registre national des agents de santé communautaires) : la cellule informatique du MINSANTE, l'administrateur système et le gestionnaire national de la DOSTS. Il décrit ce qu'elles font, dans l'ordre où elles le font. Les manuels par profil d'utilisateur, les procédures opérationnelles et le matériel de formation sont des documents distincts du même livrable D4.")
L.encadre('Statut.', "Version provisoire, rédigée avant le pilote, en français ; la version anglaise suivra. Les points qui dépendent du serveur du MINSANTE (système, ressources, sauvegardes hors site, certificat, accès au code) sont marqués « **à confirmer** » ; les écarts connus entre l'application et ce qu'un exploitant attend sont réunis en annexe C. Les deux seront arrêtés avec la cellule informatique avant la version finale remise à la livraison (D7).")
L.encadre('Deux piles.', "Ce manuel décrit la pile de **production** (`docker/docker-compose.production.yml`). Le serveur de test partagé utilise `docker/docker-compose.server.yml` (mêmes commandes avec ce nom de fichier) : il tourne en mode développement, avec la documentation de l'API ouverte et un schéma de base géré automatiquement.", couleur='E8F5EE')
L.h2('Qui fait quoi')
L.tableau([
    ['Profil', 'Responsabilités liées à ce manuel'],
    ["Administrateur système (cellule informatique, rôle `ADMIN_SYSTEME`)", 'Serveur, installation, mises à jour, sauvegardes, supervision, comptes techniques, rôles et référentiels.'],
    ['Gestionnaire national (DOSTS, rôle `ADMIN_NATIONAL`)', "Comptes et rôles des utilisateurs, validation finale, import en masse, outil de collecte (formulaire de la fiche), gouvernance des attributs."],
    ['SNT Partners', "Installation initiale, mises à jour pendant la période de maintenance, rapports de maintenance."],
], largeurs=(5.5, 10.8))

# ---------------------------------------------------------------------------
L.h1('2. Architecture et composants')
L.p("La plateforme tourne dans trois conteneurs Docker orchestrés par Docker Compose.")
L.tableau([
    ['Conteneur', 'Rôle', 'Détail'],
    ['`chwml_web`', "Interface et point d'entrée", "nginx sert l'application (page unique) et relaie `/api/` vers l'API. Port publié : `8080` (`CHWML_WEB_PORT`), lié par défaut à `127.0.0.1` en production (`CHWML_WEB_BIND`, voir 5.2)."],
    ['`chwml_api`', 'Service applicatif', "NestJS (Node.js 22), code compilé, port interne `3000`, non publié. Préfixe des routes : `/api/v1`. La documentation interactive `/api/docs` est fermée en production."],
    ['`chwml_postgres`', 'Base de données', "PostgreSQL 15 avec PostGIS. Aucun port publié sur le serveur. Le schéma est créé et mis à jour par les migrations de l'application."],
], largeurs=(3, 4, 9.3))
L.p("Deux volumes Docker portent les données à protéger : `chwml_pgdata` (la base) et `chwml_uploads` (les photos des agents, dans `/app/uploads` du conteneur API). Le code, lui, se reconstruit depuis le dépôt.")
L.p("**Session des utilisateurs** : un jeton d'accès valable 8 heures par défaut (`JWT_EXPIRY`), sans renouvellement automatique ; passé ce délai, l'utilisateur se reconnecte. Un redémarrage de l'API ne déconnecte personne.")

# ---------------------------------------------------------------------------
L.h1('3. Prérequis du serveur')
L.tableau([
    ['Élément', 'Minimum proposé', 'Statut'],
    ['Système', 'Linux 64 bits récent (Ubuntu Server 22.04 LTS ou plus)', 'À confirmer avec la cellule informatique'],
    ['Docker', "Docker Engine 24 ou plus, plugin Docker Compose v2 ; le compte d'exploitation appartient au groupe `docker`", 'À confirmer : Docker autorisé ou non'],
    ['Processeur / mémoire', '2 cœurs, 4 Go de mémoire', 'Proposition à valider (mesures de charge à venir)'],
    ['Disque', "50 Go libres : la base actuelle (38 000 agents) pèse environ 150 Mo une fois sauvegardée ; prévoir la croissance, les sauvegardes et les images Docker", 'À valider'],
    ['Réseau', "Accès entrant HTTPS (443) ; accès sortant vers le registre npm pendant la construction des images (sinon images livrées déjà construites) et vers le MFL / OpenHIM une fois l'accès accordé", 'À confirmer'],
    ['Certificat', 'Certificat TLS pour le nom de domaine retenu, installé sur le serveur ou sur le mandataire inverse du MINSANTE', 'À confirmer'],
    ['Accès au code', "Le dépôt est privé : la cellule informatique reçoit un accès en lecture, ou une archive versionnée remise avec le livrable D7", 'À convenir'],
], largeurs=(3.2, 8.8, 4.3))
L.p("Le pare-feu doit laisser fermés les ports de la base (5432) et de l'API (3000) : la pile ne les publie pas. Le port web est traité en 5.2.")

# ---------------------------------------------------------------------------
L.h1('4. Installation')
L.h2('4.1 Récupérer le code')
L.code('''git clone <adresse du dépôt communiquée par SNT Partners> chwml-platform
cd chwml-platform
git checkout dev      # aucune version étiquetée à ce jour : branche de référence à convenir''')
L.h2('4.2 Créer le fichier de secrets')
L.p("Dans `docker/`, créer un fichier `.env` (jamais versionné) à côté de `docker-compose.production.yml`. Utiliser des secrets hexadécimaux : un mot de passe de base contenant `@ / : # % $` casserait l'adresse de connexion.")
L.code('''openssl rand -hex 32    # JWT_SECRET
openssl rand -hex 24    # DATABASE_PASSWORD''')
L.code('''DATABASE_NAME=chwml
DATABASE_USER=chwml
DATABASE_PASSWORD=<48 caractères hexadécimaux>
JWT_SECRET=<64 caractères hexadécimaux>
CORS_ORIGINS=https://<nom de domaine de la plateforme>
CHWML_WEB_PORT=8080''')
L.code('chmod 600 docker/.env')
L.p("Les scripts d'exploitation (`docker/scripts/`) lisent ce même fichier pour connaître le nom de la base. Les commandes de ce manuel qui écrivent `-U chwml -d chwml` supposent ces noms : les remplacer si `DATABASE_USER` ou `DATABASE_NAME` sont différents.")
L.h2("4.3 Construire, démarrer et attendre l'API")
L.code(f'''cd docker
{DC} up -d --build
PORT=$(grep -E '^CHWML_WEB_PORT=' .env | cut -d= -f2); PORT=${{PORT:-8080}}
for i in $(seq 1 60); do
  [ "$(curl -s -o /dev/null -w '%{{http_code}}' http://127.0.0.1:$PORT/api/v1/acces/menu)" = "401" ] && break; sleep 5
done
{DC} ps''')
L.p("La boucle attend jusqu'à cinq minutes que l'API réponde (`401` attendu sans jeton). Au premier démarrage, l'API **applique les migrations** : elle crée les extensions PostgreSQL (PostGIS, recherche floue), les 35 tables du schéma et la séquence des codes ASC. Si le délai est dépassé, lire `" + DC + " logs api --tail 100`. Les trois conteneurs doivent être « Up » (« healthy » une fois les contrôles de santé passés).")
L.h2('4.4 Vérifier le schéma')
L.code('''docker exec chwml_postgres psql -U chwml -d chwml -At -c "SELECT name FROM migrations"
docker exec chwml_postgres psql -U chwml -d chwml -At -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'"''')
L.p("Résultat attendu : `ReferenceInitiale1700000000000`, `DerniereConnexion1763700000000`, `StatutDepuis1763800000000` et `RegistresGouvernance1795287857103`, puis `37` (les 35 tables de l'application, la table des migrations et la table `spatial_ref_sys` de PostGIS).")
L.h2('4.5 Charger le catalogue (rôles, permissions, menu, géographie)')
L.code(f'''{DC} exec -T api npm run seed:catalogue''')
L.p("Cette commande crée les rôles, leurs permissions, le menu, les référentiels de saisie (modules de formation, organisations contractuelles…) et la géographie (régions, départements, arrondissements, districts et aires de santé). Elle ne crée aucun compte.")
L.encadre('À savoir.', "Le catalogue **réaligne les rôles livrés** (permissions, libellé, description) sur la version du code, à chaque fois qu'il est rejoué, c'est-à-dire à toute mise à jour qui le modifie. Une permission ajoutée ou retirée à la main sur un rôle livré peut donc disparaître : pour un besoin propre à l'établissement, créer un rôle personnalisé (6.5). Le même chargement exécute aussi des reprises idempotentes sur les fiches existantes (statut des fiches validées, préfixe des codes). `-- --force` impose de rejouer même si rien n'a changé, et **écrase alors aussi les entrées de menu et les noms de localités retouchés à l'écran**.")
L.h2('4.6 Créer le premier administrateur')
L.p("Saisir les lignes **une à une** (ne pas coller le bloc entier dans un terminal sans collage protégé : la ligne suivante serait lue comme mot de passe).")
L.code(f'''read -rs -p "Mot de passe provisoire (12 caractères au moins) : " ADMIN_PASSWORD; export ADMIN_PASSWORD; echo
{DC} exec -T \\
  -e ADMIN_EMAIL=prenom.nom@exemple.cm -e ADMIN_PASSWORD \\
  -e ADMIN_NOM=Nom -e ADMIN_PRENOM=Prenom \\
  api npm run seed:admin
unset ADMIN_PASSWORD''')
L.p("Le mot de passe est saisi sans écho et transmis par l'environnement : il n'apparaît ni dans l'historique du shell ni dans la liste des processus. Le compte reçoit le rôle `ADMIN_NATIONAL` (ou un autre avec `-e ADMIN_ROLE=ADMIN_SYSTEME`). Le mot de passe est provisoire : l'application demande de le changer à la première connexion. Si l'adresse existe déjà, ni son mot de passe ni ses rôles ne sont modifiés.")
L.p("**Créer au moins deux administrateurs**, de personnes différentes : un compte administrateur ne peut pas réinitialiser son propre mot de passe (voir 11.3 pour la récupération).")
L.encadre("Ne pas utiliser `npm run seed` en production.", "Cette commande crée des comptes de démonstration aux mots de passe connus. Elle est réservée aux postes de développement et de test.", couleur='FDECEC')
L.h2('4.7 Vérifier localement')
L.tableau([
    ['Contrôle', 'Commande', 'Résultat attendu'],
    ["Sonde de l'API", '`curl http://127.0.0.1:8080/api/v1/health`', '`{"status":"ok", …}`'],
    ['Authentification exigée', '`curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:8080/api/v1/acces/menu`', '`401` (sans jeton)'],
    ['Interface', '`curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:8080/`', '`200`'],
    ['Documentation de l\'API fermée', '`curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:8080/api/docs`', '`404`'],
], largeurs=(3.8, 7.5, 5))
L.p("La connexion depuis un navigateur et le contrôle du certificat se font **après** la mise en place du HTTPS (5.2).")

# ---------------------------------------------------------------------------
L.h1('5. Configuration')
L.h2("5.1 Variables d'environnement (docker/.env)")
L.tableau([
    ['Variable', 'Rôle', 'Valeur / remarque'],
    ['`DATABASE_NAME`, `DATABASE_USER`, `DATABASE_PASSWORD`', 'Base de données PostgreSQL', "Lues par la pile et par les scripts d'exploitation. Lues **seulement à la première création** de la base : les modifier ensuite ne change pas le compte existant (voir 11.4)."],
    ['`JWT_SECRET`', "Signature des jetons d'accès", "64 caractères hexadécimaux. Le changer déconnecte tous les utilisateurs."],
    ['`JWT_EXPIRY`', "Durée de la session", "`8h` par défaut (exemples : `12h`, `30m`). Aucun renouvellement : reconnexion à l'échéance."],
    ['`CORS_ORIGINS`', 'Origines autorisées', "Adresse(s) publique(s) de la plateforme, séparées par des virgules."],
    ['`CHWML_WEB_PORT`, `CHWML_WEB_BIND`', 'Port et adresse de liaison du conteneur web', "`8080` et `127.0.0.1` par défaut en production (voir 5.2)."],
    ['`ASSISTANCE_CANAL`', "Canal désigné pour signaler un incident (POS-08)", "Adresse électronique ou outil de tickets, en texte libre (exemple : `assistance@exemple.cm`). Affiché en haut de l'écran Journal des incidents ; vide, l'écran avertit qu'aucun canal n'est désigné. À communiquer aussi aux utilisateurs."],
    ['`SWAGGER_ENABLED`', "Documentation interactive de l'API", "`false` en production. `true` pour l'ouvrir ponctuellement (puis la refermer)."],
    ['`NPM_STRICT_SSL`', "Vérification SSL du registre npm à la construction", "`true` par défaut. `false` seulement derrière un proxy qui intercepte le TLS."],
    ['`MFL_BASE_URL`, `MFL_OPENHIM_USER`, `MFL_OPENHIM_PASSWORD`, `MFL_USER`, `MFL_PASSWORD`', "Accès à la liste des formations sanitaires (MFL) derrière l'OpenHIM", "Vides tant que l'accès n'est pas accordé par le MINSANTE."],
    ['`MFL_TIMEOUT_MS`, `MFL_STATUT_VALIDATION`, `MFL_COORDONNEES`, `MFL_ATTRIBUTS_JSON`, `MFL_SYNC_INTERVALLE_HEURES`', 'Réglages de la synchronisation MFL', "Valeurs par défaut adaptées ; voir `docs/mfl-tests-reels.md`."],
    ['`NODE_EXTRA_CA_CERTS`', "Autorité de certification interne pour joindre le MFL", "À renseigner si le MFL utilise une autorité interne."],
], largeurs=(5, 4.6, 6.7))
L.p("Après toute modification de `docker/.env`, recréer les conteneurs concernés : `" + DC + " up -d`.")
L.p("Valeurs fixées par la pile, à ne pas modifier : `NODE_ENV=production`, `API_PREFIX=api/v1`.")
L.h2('5.2 Nom de domaine, HTTPS et port web')
L.p("Le conteneur web parle en HTTP sur le port 8080. Le chiffrement TLS est à assurer **devant** lui : mandataire inverse du MINSANTE, ou nginx / Caddy sur le serveur, qui relaie vers `127.0.0.1:8080` en transmettant `X-Forwarded-For` et `X-Forwarded-Proto`.")
L.puces([
    "Par défaut, le port 8080 est lié à `127.0.0.1` : il n'est joignable que depuis le serveur lui-même, donc par un mandataire TLS installé sur ce serveur, et les mots de passe ne peuvent pas circuler en clair vers `http://adresse:8080`.",
    "Si le mandataire TLS est **sur une autre machine**, mettre `CHWML_WEB_BIND=0.0.0.0` et restreindre l'accès au port 8080 aux seules adresses du mandataire (règles de la chaîne `DOCKER-USER`) : le pare-feu ordinaire du système ne filtre pas les ports publiés par Docker.",
])
L.p("**À confirmer** avec la cellule informatique : solution de chiffrement, nom de domaine, certificat et son renouvellement.")
L.h2('5.3 Écrans de paramétrage')
L.puces([
    "**Gouvernance des attributs** : pour chaque champ de la fiche, du lieu ou de la structure sanitaire, choisir s'il se modifie directement, par une demande examinée, ou pas du tout.",
    "**Outil de collecte** (réservé à qui détient `FORMULAIRE_MANAGE`) : ajouter, modifier ou désactiver des champs et des listes de valeurs de la fiche ; chaque changement crée une version consultable.",
])

# ---------------------------------------------------------------------------
L.h1('6. Gestion des comptes et des rôles')
L.h2('6.1 Principe')
L.p("Un utilisateur reçoit un ou plusieurs **rôles**. Chaque rôle porte des **permissions** (ce qu'on peut faire) et un **périmètre** (où : national, région, district, aire de santé). Un utilisateur ne voit et ne modifie que les fiches de son périmètre.")
L.encadre("Le territoire est obligatoire pour les rôles bornés.", "Une affectation de rôle **sans territoire vaut accès national**. L'écran des utilisateurs exige donc le choix du territoire (région, district ou aire de santé) pour les rôles de région, de district et d'aire, et l'API refuse l'affectation sans lui ou avec un territoire d'un autre type. Les comptes créés **avant** cette version, ou directement dans la base, peuvent encore en manquer : les repérer avec la requête du 6.3.", couleur='FFF7E0')
L.tableau([
    ['Rôle (code)', 'Libellé', 'Périmètre'],
    ['`ADMIN_NATIONAL`', 'Gestionnaire national (DOSTS)', 'National'],
    ['`ADMIN_SYSTEME`', 'Administrateur système (cellule informatique)', 'National'],
    ['`POINT_FOCAL_REGIONAL`', 'Point focal régional (DRSP)', 'Région'],
    ['`EQUIPE_CADRE_DISTRICT`', 'Équipe cadre de district', 'District'],
    ['`RESPONSABLE_FOSA`', "Contributeur (chef d'aire de santé)", 'Aire de santé'],
    ['`UNITE_SIS_AUDIT`', 'Contrôleur qualité (CIS)', 'National'],
    ['`PARTENAIRE_TECHNIQUE`', 'Utilisateur en lecture (données agrégées)', 'Configurable'],
], largeurs=(4.8, 7.7, 3.8))
L.p("Le rôle `ADMIN_SYSTEME` ne donne pas accès aux fiches, mais il permet de gérer les rôles : un administrateur système peut donc s'attribuer un rôle qui y donne accès. L'attribution est tracée au journal d'audit.", italique=True)
L.h2('6.2 Créer un compte')
L.puces([
    "Menu **Utilisateurs**, bouton « Nouvel utilisateur ».",
    "Renseigner l'identité (nom, prénom, adresse électronique) et l'accès : mot de passe provisoire d'au moins 8 caractères, rôle.",
    "Pour un rôle de région, de district ou d'aire, choisir le **territoire** (région, puis district, puis aire de santé selon le rôle) : le formulaire ne s'enregistre pas sans lui.",
    "Avant d'enregistrer, vérifier que la formation de la personne figure au **Journal de formation** (menu du même nom) pour la même adresse électronique : sinon la plateforme refuse la création (POS-07). Une **dérogation motivée** (champ prévu au formulaire, 15 caractères au moins) permet de passer outre ; elle est inscrite au journal avec sa justification. Le compte `ADMIN_SYSTEME` ne peut pas écrire dans le journal (il consulte seulement) : les formations sont enregistrées par le gestionnaire national ou le point focal régional.",
    "Communiquer le mot de passe provisoire à l'intéressé par un canal sûr. À sa première connexion, l'application lui demande d'en choisir un autre.",
], numerotees=True)
L.p("Permissions nécessaires : `USER_CREATE`, `USER_READ`, `ACCES_ROLE_ASSIGN` ; pour modifier un compte ou réinitialiser un mot de passe : `USER_UPDATE` (gestionnaire national et administrateur système). L'obligation de changer le mot de passe est appliquée par l'interface ; l'API, elle, accepte le jeton obtenu avec le mot de passe provisoire.")
L.p("**Comptes inactifs (POS-05).** L'écran Utilisateurs affiche la dernière connexion de chaque compte et signale en rouge les comptes actifs sans connexion depuis plus de 90 jours ; les comptes créés avant cette version n'ont pas de date de connexion et sont comptés depuis leur création. Cette date est mémorisée à chaque connexion réussie ; le détail de chaque connexion n'est pas tracé (annexe C, point 3).", italique=True)
L.h2('6.3 Territoire d\'un compte existant, et contrôle')
L.p("Pour ajouter un rôle à un compte, ou en changer le territoire : **Utilisateurs, « Gérer les rôles »**, choisir le rôle puis son territoire. Une affectation existante ne se modifie pas : révoquer l'ancienne et en ajouter une nouvelle.")
L.p("**Contrôle à lancer après chaque création de compte ou ajout de rôle, et chaque mois** : cette requête liste les comptes de rôle non national qui n'ont pas de territoire (donc voient tout le pays). Elle doit renvoyer zéro ligne.")
L.code('''docker exec -it chwml_postgres psql -U chwml -d chwml -c "
SELECT u.email, r.code FROM users u
  JOIN user_role_assignments a ON a.\\"userId\\" = u.id AND a.\\"dateFin\\" IS NULL
  JOIN roles r ON r.id = a.\\"roleId\\"
 WHERE r.\\"typePerimetre\\" <> 'NATIONAL' AND a.\\"perimetreLocaliteId\\" IS NULL;"''')
L.p("Le rôle `PARTENAIRE_TECHNIQUE` (périmètre configurable) ne voit que des données agrégées : il peut apparaître dans cette liste sans que ce soit une anomalie. Pour un compte ancien qui manque de territoire, la correction passe par l'écran (révoquer l'affectation, la recréer avec son territoire) ; en dernier recours, depuis la console de la base : `UPDATE user_role_assignments SET \"perimetreLocaliteId\" = '<id de la localité>' WHERE …` après avoir cherché l'identifiant avec `SELECT id, type, nom FROM localites WHERE type = 'DISTRICT' AND nom = '…'` (cette voie n'est pas tracée au journal d'audit : la consigner).")
L.h2('6.4 Autres opérations sur un compte')
L.tableau([
    ['Opération', 'Où', 'Effet'],
    ["Modifier l'identité", 'Utilisateurs, « Modifier »', 'Met à jour nom, prénom, adresse.'],
    ['Réinitialiser le mot de passe', 'Utilisateurs, « Réinitialiser »', "Définit un mot de passe provisoire ; le changement est exigé à la prochaine connexion."],
    ['Désactiver / réactiver', 'Utilisateurs, interrupteur de statut', "Bloque ou rétablit la connexion sans supprimer le compte ni l'historique."],
    ['Ajouter ou retirer un rôle', 'Utilisateurs, « Gérer les rôles »', "Révocation datée : l'historique des affectations est conservé."],
], largeurs=(4.5, 5.2, 6.6))
L.p("Garde-fous : on ne peut ni désactiver ni réinitialiser son propre compte ; un rôle encore attribué ne peut pas être supprimé. Mots de passe : 8 caractères au minimum, aucune autre règle imposée par l'application : demander des mots de passe longs est une consigne d'exploitation. **Essais de connexion** : après 10 échecs en 15 minutes sur un même compte (60 depuis une même adresse), l'application répond « Trop de tentatives » ; les compteurs sont en mémoire et repartent de zéro au redémarrage de l'API.")
L.h2('6.5 Rôles personnalisés')
L.p("Menu **Rôles & Permissions** : créer un rôle, choisir son périmètre, cocher ses permissions (groupées par domaine), activer le masquage des champs sensibles. Un rôle supprimé doit n'être plus attribué. **Pour un besoin propre à l'établissement, créer un rôle personnalisé plutôt que modifier un rôle livré** : les rôles livrés sont réalignés par le catalogue (4.5).")
L.h2('6.6 Matrice des rôles et des permissions')
L.p("Situation du code livré (`ROLE_PERMISSIONS_MATRIX`) ; ● = permission accordée. Les écrans sont réservés à qui détient la permission correspondante : un utilisateur sans elle voit un écran « Vous n'avez pas accès à cet écran » s'il ouvre l'adresse à la main.")
perms = [
    ('Consulter les fiches', 'ASCP_READ', 'ADPFU'),
    ('Créer une fiche', 'ASCP_CREATE', 'ADF'),
    ('Modifier une fiche', 'ASCP_UPDATE', 'ADF'),
    ('Soumettre au district (étape 1)', 'ASCP_SUBMIT', 'ADF'),
    ('Enregistrer au district (étape 2)', 'ASCP_REGISTER', 'AD'),
    ('Confirmer à la région (étape 3)', 'ASCP_CONFIRM', 'AP'),
    ('Valider / rejeter (étape finale)', 'ASCP_VALIDATE', 'A'),
    ('Importer des agents en masse', 'ASCP_IMPORT', 'A'),
    ('Tableaux de bord et exports', 'ASCP_STATS_READ', 'ASPDUT'),
    ('Soumettre une demande de modification', 'DEMANDE_CREATE', 'ADF'),
    ('Modifier sa demande avant examen', 'DEMANDE_UPDATE', 'ADF'),
    ('Examiner une demande de modification', 'DEMANDE_REVIEW', 'APD'),
    ('Consulter les demandes', 'DEMANDE_READ', 'ADPFU'),
    ('Fusionner les doublons', 'DOUBLON_MERGE', 'AD'),
    ('Consulter les doublons', 'DOUBLON_READ', 'ADPU'),
    ('Consulter la géographie', 'GEO_READ', 'ASPDFU'),
    ('Gérer les référentiels', 'REFERENTIEL_MANAGE', 'AS'),
    ('Créer / modifier un compte', 'USER_CREATE, USER_UPDATE', 'AS'),
    ('Activer / désactiver un compte', 'USER_DEACTIVATE', 'AS'),
    ('Consulter les comptes', 'USER_READ', 'AS'),
    ('Gérer les rôles et leurs permissions', 'ROLE_MANAGE, ACCES_ROLE_ASSIGN', 'AS'),
    ("Consulter le journal d'audit", 'AUDIT_READ', 'ASU'),
    ("Modifier l'outil de collecte", 'FORMULAIRE_MANAGE', 'A'),
]
cols = [('A', 'Gest. nat.'), ('S', 'Adm. syst.'), ('P', 'Pt focal rég.'), ('D', 'District'), ('F', 'Aire santé'), ('U', 'Contrôleur'), ('T', 'Partenaire')]
lignes = [['Fonction', 'Permission'] + [c[1] for c in cols]]
for lib, code, qui in perms:
    lignes.append([lib, code] + ['●' if c[0] in qui else '' for c in cols])
L.tableau(lignes, largeurs=(4.3, 3.3, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2), taille=8)
L.p("Note : `FORMULAIRE_MANAGE` est aujourd'hui accordée au gestionnaire national, alors que la réunion du 07/10/2026 l'a réservée au super-administrateur de la DOSTS : à trancher avec la DOSTS (annexe C).", italique=True)

# ---------------------------------------------------------------------------
L.h1('7. Données de référence et données des agents')
L.h2('7.1 Référentiel géographique')
L.p("Il se charge avec le catalogue (4.5) : 10 régions, 58 départements, 360 arrondissements, 214 districts de santé et 2 251 aires de santé, issus du shapefile et des listes de la DOSTS. Le menu **Référentiel géographique** permet de corriger un élément. Ajouter une aire ou un district : modifier `backend/src/database/data/districts-aires-sante.csv`, reconstruire l'image de l'API (`up -d --build`), puis exécuter le chargement **dans le conteneur** :")
L.code(f'{DC} exec -T api npm run seed:geo')
L.p("Un rechargement du catalogue peut écraser des noms de localités corrigés à l'écran : noter les corrections faites à la main.")
L.h2('7.2 Formations sanitaires (MFL)')
L.p("À cette version, la synchronisation avec le MFL n'a **pas d'écran** : elle se commande par des appels à l'API, avec la permission `REFERENTIEL_MANAGE`. Comme la documentation interactive est fermée en production, utiliser `curl` depuis le serveur :")
L.code('''PORT=8080
TOKEN=$(curl -s -X POST http://127.0.0.1:$PORT/api/v1/auth/login -H 'Content-Type: application/json' \\
  -d '{"email":"prenom.nom@exemple.cm","password":"<mot de passe>"}' | sed -E 's/.*"access_token":"([^"]+)".*/\\1/')
curl -s -H "Authorization: Bearer $TOKEN" http://127.0.0.1:$PORT/api/v1/mfl/etat
curl -s -X POST -H "Authorization: Bearer $TOKEN" http://127.0.0.1:$PORT/api/v1/mfl/connexion/tester
curl -s -X POST -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{"simuler": true}' http://127.0.0.1:$PORT/api/v1/mfl/synchronisations''')
L.tableau([
    ['Appel', 'Rôle'],
    ['`GET /api/v1/mfl/etat`', "État de la configuration et de la dernière synchronisation."],
    ['`POST /api/v1/mfl/connexion/tester`', "Teste la connexion au MFL avec les variables `MFL_*`."],
    ['`POST /api/v1/mfl/synchronisations`', "Lance une synchronisation. **Sans paramètre, c'est une simulation** : pour écrire, envoyer `{\"simuler\": false}`."],
    ['`GET /api/v1/mfl/synchronisations`', "Historique des passages."],
], largeurs=(6.5, 9.8))
L.p("La connexion exige que les variables `MFL_*` (5.1) soient renseignées par le MINSANTE. Le menu « Synchro » est autre chose : il concerne la synchronisation hors ligne de l'appareil de l'utilisateur. Éviter de laisser le mot de passe dans l'historique du shell (saisie sans écho comme en 4.6).")
L.h2('7.3 Import en masse des agents')
L.p("Écran **Import des agents** (permission `ASCP_IMPORT`) : fichier .csv ou .xlsx, 60 000 lignes et 30 Mo au plus. La procédure est toujours la même : simuler d'abord, lire le rapport (créées, mises à jour, déjà conformes, rejetées, avertissements), corriger le fichier, puis lancer l'import réel. Les fiches importées restent en brouillon et entrent dans la chaîne de validation, sauf si le gestionnaire national coche « Marquer les fiches comme validées ». Détail des colonnes, des modes et des règles : `docs/import-agents.md`.")
L.encadre('Précautions.', "Faire une **sauvegarde** (section 9) avant tout import réel. Une fiche validée n'est plus modifiée par un import. Une cellule vide n'efface jamais une valeur existante. Un import de 38 000 lignes dure **25 à 35 minutes** ; l'avancement s'affiche à l'écran, et un import interrompu par un redémarrage se relance avec le même fichier sans créer de doublon : ne pas en lancer un second tant que le premier est « en cours ».")
L.h2('7.4 Doublons')
L.p("L'écran **Doublons** liste les fiches qui se ressemblent et permet de lancer un balayage, de fusionner deux fiches ou d'écarter une paire. Le balayage utilise l'extension `pg_trgm`, créée par la migration de référence. La fusion est tracée au journal d'audit.")

# ---------------------------------------------------------------------------
L.h1('8. Mises à jour et déploiement')
L.h2('8.1 Principe')
L.p("Le serveur de test se met à jour automatiquement : toute fusion vers la branche `dev` déclenche le workflow `Déploiement serveur de développement` (GitHub Actions) qui **commence par vérifier** que l'API compile, que ses tests passent et que l'interface se construit, puis, par SSH sur le serveur : récupère le code, reconstruit la pile, attend que l'API réponde (réponse `401` attendue sans jeton), puis met à niveau le catalogue **seulement s'il a changé**. Aucune donnée saisie n'est touchée. Le serveur du MINSANTE demande un workflow distinct, avec ses propres approbations, à convenir avec la cellule informatique (déploiement automatique ou manuel, étiquette de version).")
L.p("Les évolutions du schéma de la base passent par des **migrations**, rejouées au démarrage de l'API en production : une mise à jour qui en contient une modifie la base dès son démarrage.")
L.h2('8.2 Mise à jour manuelle')
L.code(f'''cd chwml-platform
docker/scripts/sauvegarder.sh /srv/chwml-sauvegardes            # sauvegarder AVANT (code de sortie 0 exigé)
git fetch --prune origin
git checkout <branche> && git pull --ff-only origin <branche>
cd docker
{DC} up -d --build
PORT=$(grep -E '^CHWML_WEB_PORT=' .env | cut -d= -f2); PORT=${{PORT:-8080}}
for i in $(seq 1 60); do
  [ "$(curl -s -o /dev/null -w '%{{http_code}}' http://127.0.0.1:$PORT/api/v1/acces/menu)" = "401" ] && break; sleep 5
done
{DC} exec -T api npm run seed:catalogue
git rev-parse --short HEAD                                      # version déployée, à noter''')
L.p("Noter la version déployée : elle figure au rapport mensuel de maintenance (D8).")
L.h2('8.3 Retour arrière')
L.puces([
    f"Code : `git checkout <version précédente>` (l'arbre passe en « tête détachée » : revenir ensuite avec `git checkout <branche>` avant le prochain `git pull`), puis `{DC} up -d --build` depuis `docker/`.",
    "**Après une migration de schéma, le retour arrière du code ne suffit pas** : le nouveau schéma reste en place. Restaurer la sauvegarde faite juste avant la mise à jour (9.5), puis revenir à la version précédente.",
], numerotees=True)

# ---------------------------------------------------------------------------
L.h1('9. Sauvegarde et restauration')
L.h2('9.1 Ce qui est sauvegardé')
L.p("Trois scripts livrés dans `docker/scripts/` (à rendre exécutables : `chmod +x docker/scripts/*.sh`) : `sauvegarder.sh` (base et photos, avec empreintes SHA-256), `restaurer.sh` et `sonde.sh` (10.1). Ils lisent `docker/.env` ; les fichiers produits ne sont lisibles que de leur propriétaire ; chaque ligne affichée est datée (heure du Cameroun), ce qui fait du journal une preuve pour le rapport de maintenance.")
L.h2('9.2 Sauvegarder')
L.code('''docker/scripts/sauvegarder.sh /srv/chwml-sauvegardes''')
L.p("Le script crée `base_<base>_<date>.dump`, `chwml_uploads_<date>.tar.gz` et `chwml_<date>.sha256`, vérifie que la base est lisible par `pg_restore`, puis supprime les sauvegardes et copies de sécurité de plus de 30 jours (`CHWML_RETENTION_JOURS`). Codes de sortie : **0** tout est bon ; **1** la base n'a pas pu être sauvegardée (fichiers incomplets supprimés) ; **3** la base est sauvegardée mais pas les photos (le fichier de la base est conservé). Un code non nul se voit au contrôle du 10.1.")
L.h2('9.3 Planifier')
L.p("Sauvegarde quotidienne à 2 h, par la table `cron` du compte d'exploitation (`crontab -e`). Le dossier des sauvegardes et celui des journaux doivent appartenir à ce compte (créer le premier avec les droits d'administration puis `chown`) :")
L.code('''sudo mkdir -p /srv/chwml-sauvegardes && sudo chown "$USER": /srv/chwml-sauvegardes
mkdir -p ~/chwml-logs
0 2 * * *  cd ~/chwml-platform && docker/scripts/sauvegarder.sh /srv/chwml-sauvegardes >> ~/chwml-logs/sauvegarde.log 2>&1''')
L.p("**Tester la tâche réelle** après l'avoir installée : lancer la commande de la même façon que cron (`env -i PATH=/usr/bin:/bin:/usr/local/bin HOME=$HOME bash -c '…'`), puis lire le journal. **À confirmer** : emplacement des sauvegardes sur le serveur du MINSANTE, durée de conservation, et **copie hors du serveur**, chiffrée (les sauvegardes contiennent CNI et téléphones) : un second support ou un second site. Une sauvegarde qui reste sur le disque qu'elle protège ne protège pas d'une panne de ce disque.")
L.p("Objectifs proposés, à valider : point de reprise (données perdues au maximum) **24 heures** ; délai de reprise (service rétabli) **8 heures ouvrées**.", italique=True)
L.h2('9.4 Vérifier une sauvegarde (à faire chaque mois)')
L.code('''docker/scripts/restaurer.sh --verifier /srv/chwml-sauvegardes/base_chwml_2026-11-20_0200.dump''')
L.p("Le script contrôle l'empreinte, restaure la sauvegarde dans une base jetable (`chwml_verif`), compte les agents, les utilisateurs et les localités, puis supprime la base jetable : la base en service n'est jamais touchée. Il sort en erreur si l'empreinte ne correspond pas ou si aucun agent n'est restauré. Le résultat (« Restauration vérifiée : N agents, … ») s'inscrit au rapport mensuel de maintenance (D8). Premier essai, sur la base de test du 20/11/2026 : 38 228 agents, 6 utilisateurs, 2 893 localités restaurés ; un fichier volontairement altéré est refusé.")
L.h2('9.5 Restaurer en cas de sinistre')
L.puces([
    "Ordre obligatoire : (1) `restaurer.sh --verifier` sur la sauvegarde choisie ; (2) `restaurer.sh --remplacer`.",
    "`--remplacer` contrôle l'empreinte et la lisibilité, fait une **copie de sécurité de la base actuelle** à côté du fichier (`securite_avant_restauration_…dump`), demande de retaper le nom de la base, arrête l'API, restaure, compte les agents et redémarre l'API.",
    "Si la base actuelle est trop abîmée pour être copiée, le script s'arrête : relancer avec `CHWML_SANS_COPIE_SECURITE=oui` pour restaurer quand même.",
    "Si la restauration échoue après la suppression de la base, **l'API reste arrêtée** (elle recréerait un schéma vide) et le message indique la copie de sécurité à rétablir.",
    "Les photos se restituent avec la commande ci-dessous.",
], numerotees=True)
L.code('''docker/scripts/restaurer.sh --remplacer /srv/chwml-sauvegardes/base_chwml_2026-11-20_0200.dump
docker exec -i chwml_api tar -C /app -xzf - < /srv/chwml-sauvegardes/chwml_uploads_2026-11-20_0200.tar.gz''')
L.p("Après une restauration : contrôler (4.7), se connecter, ouvrir une fiche avec photo, puis informer les utilisateurs de la perte éventuelle des saisies faites depuis la sauvegarde.")

# ---------------------------------------------------------------------------
L.h1('10. Supervision')
L.h2("10.1 Sonde d'exploitation")
L.p("`docker/scripts/sonde.sh` vérifie, en une passe : la réponse de `/api/v1/health`, que la base accepte des connexions, que les trois conteneurs tournent, l'occupation du disque (alerte à 80 %, sur `/` et sur le dossier des sauvegardes) et l'âge de la dernière sauvegarde (alerte au-delà de 26 heures). Elle écrit une ligne datée par problème et sort avec un code non nul, ce qui permet de la brancher sur la supervision du MINSANTE.")
L.code('''*/5 * * * *  cd ~/chwml-platform && CHWML_JOURNAL=~/chwml-logs/sonde.csv docker/scripts/sonde.sh /srv/chwml-sauvegardes >> ~/chwml-logs/sonde.log 2>&1''')
L.p("Avec `CHWML_JOURNAL`, chaque passage ajoute une ligne `date;OK` ou `date;KO` (KO : service muet, base inaccessible ou conteneur arrêté). Codes de sortie : 1 service ou base ; 2 conteneur arrêté ; 3 disque ; 4 sauvegarde absente ou trop ancienne. L'adresse sondée suit `CHWML_WEB_PORT` et `CHWML_WEB_BIND` ; `CHWML_URL_SONDE` la remplace (par exemple pour sonder l'adresse publique).")
L.p("**Tickets du mois** : le Journal des incidents de la plateforme (POS-08) fournit les tickets au format du rapport de maintenance (champ `tickets`) : `GET /api/v1/gouvernance/incidents/maintenance?du=2026-12-01&au=2027-01-01`, avec le jeton d'un compte qui a le droit `INCIDENT_READ`. Un incident non encore classé (critique ou standard) sort sans gravité et le générateur le refuse : classer l'incident avant d'établir le rapport. Pour un incident critique, la transmission au fournisseur compte comme résolution (la première des deux dates est retenue) ; pour un incident standard, seule la résolution compte, comme dans la grille des délais.")
L.p("**Calculer la disponibilité du mois** pour le rapport de maintenance (D8) :")
L.code('''python3 tools/livrables/disponibilite-journal.py --journal ~/chwml-logs/sonde.csv --mois 2026-12 --planifiee 20''')
L.p("L'outil compte les passages KO (5 minutes chacun) **et les trous** entre deux passages (serveur éteint, cron arrêté : sans passage, on ne peut pas affirmer que le service répondait), puis écrit le bloc `disponibilite` à coller dans le fichier de données du rapport ; `--planifiee` indique les minutes de maintenance annoncée à l'avance. Une sonde qui tourne sur le serveur ne voit pas l'arrêt du serveur lui-même : une sonde externe (supervision du MINSANTE) reste souhaitable.")
L.p("**À convenir** : qui est prévenu et comment (courriel de cron, outil de supervision du MINSANTE), et le contact d'escalade chez SNT Partners (nom, canal, horaires) : « à renseigner » à la livraison. La sonde ne voit pas l'expiration du certificat ni la fraîcheur des copies hors serveur.")
L.h2('10.2 Autres contrôles')
L.tableau([
    ['Contrôle', 'Comment', 'Fréquence'],
    ["État des conteneurs", f"`{DC} ps` (« healthy » pour la base, l'API et le web)", 'Quotidien'],
    ['Erreurs applicatives', f'`{DC} logs api --tail 100`', 'Quotidien'],
    ['Journal d\'audit', "Menu **Journal d'audit** : voir ce qu'il couvre en 12", 'Hebdomadaire'],
    ["Comptes sans périmètre", "Requête du 6.3", 'Après chaque création de compte ou ajout de rôle, et chaque mois'],
    ['Mémoire du serveur', '`free -h`', 'Hebdomadaire'],
], largeurs=(4, 9, 3.3), taille=9)
L.h2('10.3 Journaux')
L.code(f'''{DC} logs -f api
{DC} logs --tail 200 postgres''')
L.p("La pile limite chaque journal à 5 fichiers de 20 Mo. En production (`NODE_ENV=production`), l'API ne journalise pas les requêtes SQL. **Sur le serveur de test (mode développement), elle les journalise avec leurs valeurs**, donc des noms, CNI et téléphones d'agents, en particulier pendant un import : y traiter les journaux comme des données personnelles.")
L.h2('10.4 Disponibilité')
L.p("Le rapport mensuel de maintenance (D8) donne la disponibilité du mois : minutes de réponse correcte rapportées à la durée du mois hors maintenance planifiée annoncée ; objectif 99,5 %, soit au plus 3 h 36 d'indisponibilité subie pour un mois de 30 jours.")

# ---------------------------------------------------------------------------
L.h1('11. Incidents et reprise')
L.h2('11.1 Premiers gestes')
L.puces([
    "Constater : la sonde (4.7) répond-elle ? Un autre utilisateur observe-t-il le même défaut ?",
    "Regarder l'état des conteneurs et les dernières lignes des journaux (10.3).",
    "Noter l'heure de début, les symptômes et les actions faites : ces notes alimentent le rapport d'incident.",
    "Appliquer la fiche correspondante ci-dessous ; si elle ne suffit pas, escalader à SNT Partners.",
], numerotees=True)
L.h2('11.2 Fiches de dépannage')
L.tableau([
    ['Symptôme', 'Cause probable', 'Action'],
    ["La page ne s'ouvre pas", 'Conteneur web arrêté, pare-feu, certificat expiré', f"`{DC} ps` ; relancer `up -d` ; contrôler le certificat et le mandataire inverse."],
    ["L'interface s'ouvre, la connexion échoue (erreur serveur)", 'API arrêtée ou base indisponible', f"`{DC} logs api --tail 100` ; `{DC} restart api` ; vérifier la base (10.2)."],
    ["« Identifiants invalides » pour un utilisateur", 'Mot de passe oublié, compte désactivé', 'Réinitialiser ou réactiver le compte (6.4) ; pour un administrateur, voir 11.3.'],
    ["« Trop de tentatives de connexion »", "10 échecs en 15 minutes sur le compte, ou 60 depuis l'adresse", "Attendre 15 minutes, ou redémarrer l'API (les compteurs sont en mémoire) après avoir vérifié qu'il ne s'agit pas d'une attaque."],
    ["Un utilisateur doit se reconnecter", "Jeton de 8 heures expiré, ou `JWT_SECRET` modifié", "Normal après la durée de session ou un changement de secret."],
    ["L'API redémarre en boucle", 'Variable manquante ou base inaccessible', f"Lire les 40 dernières lignes du journal de l'API ; compléter `docker/.env` ; `{DC} up -d`."],
    ['Disque plein', 'Sauvegardes, images Docker ou données trop nombreuses', "`df -h` ; supprimer d'anciennes sauvegardes **déjà copiées ailleurs** ; `docker image prune`."],
    ["Import bloqué sur « en cours »", "Fichier volumineux, ou API redémarrée en cours d'import", "Attendre (25 à 35 minutes pour 38 000 lignes) ; si l'API a redémarré, relancer le même fichier : l'import est rejouable."],
    ['Carte ou tableau de bord vide', "Aucune fiche dans le périmètre de l'utilisateur, ou géographie non chargée", f"Vérifier le périmètre du compte (6.3) ; en dernier recours `{DC} exec -T api npm run seed:catalogue -- --force` (attention : écrase menu et noms de localités retouchés, voir 4.5)."],
    ['Balayage de doublons en erreur', "Extension `pg_trgm` absente (base créée avant la migration de référence)", 'Exécuter : `docker exec chwml_postgres psql -U chwml -d chwml -c "CREATE EXTENSION IF NOT EXISTS pg_trgm;"`.'],
    ['Synchronisation MFL en échec', 'Accès non accordé, certificat, délai', "Vérifier les variables `MFL_*` (5.1) et appeler `POST /api/v1/mfl/connexion/tester` (7.2)."],
], largeurs=(4.2, 4.8, 7.3), taille=9)
L.h2("11.3 Compte administrateur verrouillé")
L.p("Si tous les administrateurs ont perdu leur mot de passe, `seed:admin` le remplace pour un compte **existant** quand `ADMIN_REINITIALISER=oui` est précisé ; le compte est réactivé et le changement du mot de passe est exigé à la prochaine connexion. **Ses rôles ne sont pas modifiés** : réinitialiser le mot de passe d'un point focal ne le rend pas administrateur. Seul `-e ADMIN_ROLE=<rôle>`, précisé explicitement, ajoute un rôle au compte.")
L.code(f'''read -rs -p "Nouveau mot de passe provisoire : " ADMIN_PASSWORD; export ADMIN_PASSWORD; echo
{DC} exec -T -e ADMIN_EMAIL=prenom.nom@exemple.cm -e ADMIN_PASSWORD -e ADMIN_REINITIALISER=oui api npm run seed:admin
unset ADMIN_PASSWORD''')
L.p("L'opération exige l'accès au serveur : elle est tracée par l'historique d'exploitation, pas par le journal d'audit de la plateforme. Consigner qui l'a faite et pourquoi.")
L.h2('11.4 Rotation des secrets')
L.puces([
    "`JWT_SECRET` : modifier `docker/.env`, recréer l'API (`up -d`) ; tous les utilisateurs se reconnectent.",
    "`DATABASE_PASSWORD` : **modifier d'abord le mot de passe dans la base**, puis `docker/.env`. Saisir le nouveau mot de passe sans écho et le transmettre par l'entrée standard (il ne figure pas dans la ligne de commande) : `read -rs -p 'Nouveau mot de passe base : ' NOUVEAU; echo \"ALTER USER chwml PASSWORD '$NOUVEAU'\" | docker exec -i chwml_postgres psql -U chwml -d chwml; unset NOUVEAU`. Puis reporter la valeur dans `docker/.env` et `" + DC + " up -d` : cette commande **recrée aussi le conteneur de la base** (brève coupure). Modifier seulement le fichier coupe l'API de la base, car le mot de passe d'origine n'est lu qu'à la création de la base.",
    "`DATABASE_NAME` et `DATABASE_USER` ne se changent pas sur une base existante.",
])
L.h2('11.5 Reprise après sinistre')
L.puces([
    "Préparer un serveur conforme à la section 3.",
    "Réinstaller la pile (4.1 à 4.3) avec le **même** fichier `docker/.env` : conserver une copie chiffrée de ce fichier hors du serveur.",
    "Restaurer la base et les photos depuis la dernière sauvegarde (9.5).",
    "Contrôler (4.7), puis informer les utilisateurs de la date et de l'heure de la dernière sauvegarde restaurée.",
], numerotees=True)
L.h2('11.6 Incident majeur')
L.p("Un incident majeur est signalé à la DOSTS et à SNT Partners sans délai ; SNT Partners en remet le rapport (chronologie, impact, cause, actions) **sous 48 heures**, hors du cycle mensuel (livrable D8, modèle `tools/livrables/rapport-incident-majeur.py`). **Définition proposée, à convenir** : service indisponible quatre heures consécutives ou plus, ou perte, altération ou exposition de données personnelles. Tout service indisponible est un incident « critique » au sens du manuel de gouvernance (POS-08 : accusé de réception sous 72 heures ouvrables, résolution ou transmission au fournisseur sous 72 heures).")

# ---------------------------------------------------------------------------
L.h1("12. Sécurité d'exploitation")
L.puces([
    "**Secrets** : fichier `docker/.env` en lecture réservée, copie chiffrée hors du serveur, jamais dans le dépôt ni dans un message.",
    "**Mots de passe** : provisoires à la création, changement demandé à la première connexion (6.2) ; demander des mots de passe longs ; désactiver les comptes des personnes qui quittent leur poste.",
    "**Périmètre** : attribuer le rôle le plus restreint qui suffit et **choisir le territoire** (6.2, 6.3).",
    "**Essais de connexion** : limités à 10 échecs en 15 minutes par compte et 60 par adresse (6.4).",
    "**Journal d'audit** : il trace les comptes, les rôles et leurs permissions, les affectations de rôle, le menu, et la fiche de l'agent avec toutes ses composantes (identité, catégories, parcours, activités, supervision, contrat, difficultés, zones, affectations, dotations, besoins). Il ne trace **ni les connexions, ni les référentiels (localités, structures), ni la configuration de l'outil de collecte**.",
    "**Ports** : ne jamais publier la base ni l'API ; garder le port web sur `127.0.0.1` derrière le mandataire TLS (5.2).",
    "**Données personnelles** : les fiches contiennent CNI, téléphones et photos ; limiter les exports, les journaux et les sauvegardes aux personnes habilitées, conformément à la politique de gouvernance des données (livrable D5, DOSTS) ; chiffrer les copies hors serveur.",
    "**Mises à jour** : appliquer les mises à jour de sécurité du système et des images Docker selon un calendrier convenu avec la cellule informatique.",
])

# ---------------------------------------------------------------------------
L.h1('Annexe A. Commandes utiles')
L.p("Les commandes `docker compose` se lancent depuis `docker/` ; les scripts depuis la racine du dépôt.")
L.tableau([
    ['But', 'Commande'],
    ['État de la pile', f'`{DC} ps`'],
    ["Redémarrer l'API", f'`{DC} restart api`'],
    ['Arrêter / démarrer', f'`{DC} stop` / `{DC} start`'],
    ["Journaux de l'API", f'`{DC} logs --tail 100 api`'],
    ['Console de la base', '`docker exec -it chwml_postgres psql -U chwml -d chwml`'],
    ["Nombre d'agents", '`docker exec chwml_postgres psql -U chwml -d chwml -At -c "select count(*) from ascp"`'],
    ['Catalogue', f'`{DC} exec -T api npm run seed:catalogue`'],
    ['Premier administrateur', '4.6'],
    ['Sauvegarde', '`docker/scripts/sauvegarder.sh <dossier>`'],
    ['Test de restauration', '`docker/scripts/restaurer.sh --verifier <fichier.dump>`'],
    ["Sonde d'exploitation", '`docker/scripts/sonde.sh <dossier des sauvegardes>`'],
    ['Disponibilité du mois', '`python3 tools/livrables/disponibilite-journal.py --journal <sonde.csv> --mois AAAA-MM`'],
    ['Version déployée', '`git rev-parse --short HEAD`'],
], largeurs=(4.5, 11.8), taille=9)

L.h1('Annexe B. Liste de contrôle de mise en service')
L.tableau([
    ['', 'Étape', 'Section'],
    ['☐', 'Serveur conforme (système, Docker, ressources, disque, accès au code)', '3'],
    ['☐', 'Fichier `docker/.env` créé, secrets hexadécimaux, permissions `600`', '4.2'],
    ['☐', 'Pile démarrée, API en `401`, trois conteneurs « Up »', '4.3'],
    ['☐', 'Migrations appliquées (37 tables)', '4.4'],
    ['☐', 'Catalogue chargé', '4.5'],
    ['☐', 'Deux administrateurs créés, mots de passe changés', '4.6'],
    ['☐', "Sonde, `401` sans jeton, interface, documentation fermée vérifiés en local", '4.7'],
    ['☐', 'HTTPS en place, certificat valide, port web lié à `127.0.0.1` ou restreint', '5.2'],
    ['☐', 'Connexion depuis un navigateur sur le nom de domaine', '5.2'],
    ['☐', "Comptes des utilisateurs créés avec rôles **et territoires** ; requête de contrôle à zéro ligne", '6.2, 6.3'],
    ['☐', 'Sauvegarde quotidienne planifiée et testée comme cron, copie hors serveur chiffrée organisée', '9.3'],
    ['☐', 'Première restauration vérifiée', '9.4'],
    ['☐', "Sonde planifiée, destinataires des alertes et contact d'escalade arrêtés", '10.1'],
    ['☐', "Écarts de l'annexe C levés ou acceptés par écrit", 'C'],
], largeurs=(1, 13, 2.3))

L.h1('Annexe C. Écarts connus et prérequis avant la production')
L.p("Points connus de l'équipe de développement, à traiter avant le pilote et la mise en production, ou à accepter par écrit. Les points déjà corrigés dans cette version ne figurent plus ici : migration de référence (installation sur base vierge), territoire obligatoire des rôles bornés, changement du mot de passe provisoire, gardes d'écran par permission, limitation des essais de connexion, documentation de l'API fermée en production, image de production, durée de session configurable, Redis retiré de la pile, déploiement conditionné aux vérifications.")
L.tableau([
    ['N°', 'Point', 'Conséquence', 'Action prévue'],
    ['1', "Les photos sont servies sous `/uploads/` sans contrôle d'accès", "Photo lisible par qui connaît son adresse", "Servir les photos par l'API, avec contrôle du périmètre"],
    ['2', "Aucun écran pour la synchronisation MFL ; l'appel simule par défaut", "Exploitation par appels à l'API (7.2)", "Écran de synchronisation (S16 du suivi)"],
    ['3', "Le journal d'audit ne trace ni les connexions, ni les référentiels, ni l'outil de collecte", "Détection d'usages inhabituels limitée", "Étendre l'audit aux connexions et aux référentiels"],
    ['4', "`FORMULAIRE_MANAGE` accordée au gestionnaire national, contrairement à la décision du 07/10/2026", "Plus de personnes que prévu modifient la fiche", "Trancher avec la DOSTS et corriger le catalogue ou la décision"],
    ['5', "L'obligation de changer le mot de passe provisoire n'est appliquée que par l'interface ; l'API accepte le jeton obtenu avec lui", "Un client qui ne passe pas par l'interface garde le mot de passe provisoire", "Refuser côté API toute requête (sauf changement de mot de passe) tant que le changement n'est pas fait"],
    ['6', "Le territoire d'une affectation existante ne se modifie pas (révoquer puis recréer)", "Opération en deux temps", "Modification directe depuis l'écran"],
    ['7', "Les comptes créés avant cette version peuvent manquer de territoire", "Accès national involontaire", "Requête de contrôle du 6.3 ; correction au cas par cas"],
    ['8', "Le rôle `ADMIN_SYSTEME` peut s'attribuer un rôle d'accès aux fiches", "Contournement de la séparation des rôles", "Interdire l'auto-attribution, ou la rendre visible par une alerte d'audit"],
    ['9', "HTTPS non inclus dans la pile", "Mots de passe en clair sans mandataire TLS", "Mandataire TLS du MINSANTE ou nginx/Caddy (5.2)"],
    ['10', "L'image de production contient aussi les outils de développement (nécessaires au chargement du catalogue)", "Image plus lourde", "Séparer un conteneur d'administration du conteneur de service"],
    ['11', "Le déploiement du serveur de test n'est pas encore décliné pour la production ; aucune version étiquetée ni paquet de livraison", "Installation par la cellule informatique à cadrer", "Étiquettes de version et paquet versionné (D7)"],
    ['12', "Comptes de démonstration dans `npm run seed`", "Mots de passe connus si lancé en production", "Réservé au développement ; `seed:admin` en production (4.6)"],
    ['13', "Journal de formation : le gestionnaire national peut enregistrer une formation et créer le compte ; la dérogation motivée n'est pas prévue par le manuel de gouvernance", "Le contrôle de POS-07 repose sur la responsabilité des personnes qui écrivent au journal (chaque ligne porte son auteur)", "Faire trancher par la DOSTS : séparer les rôles, ou supprimer la dérogation"],
    ['14', "Le journal de formation, avec noms et adresses, est lisible par tous les points focaux régionaux, toutes régions confondues", "Diffusion plus large que le territoire de chacun", "Limiter la liste au territoire du point focal si la DOSTS le demande"],
    ['15', "Journal des incidents : un incident ne peut pas être reclassé après l'accusé de réception, et l'examen trimestriel ne s'annule pas ; aucune alerte par courriel ; le coordinateur national n'est pas notifié par la plateforme", "Une erreur de classement se corrige hors plateforme ; les retards ne se voient qu'à l'écran", "Ajouter le reclassement tracé et les alertes si la DOSTS les retient"],
    ['16', "Les adresses électroniques des comptes sont comparées en casse exacte à la création (le journal de formation, lui, les normalise)", "Deux comptes possibles pour une même personne (A@x.cm et a@x.cm)", "Normaliser les adresses à la création et à la connexion"],
], largeurs=(0.9, 5.7, 4.7, 5), taille=9)

L.enregistrer(SORTIE)
print('Écrit :', SORTIE)
