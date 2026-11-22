"""Génère les modules de formation (livrable D4 : matériel de formation, version provisoire avant pilote).

Usage :  python tools/livrables/modules-formation.py [sortie.docx]
Défaut : docs/livrables/D4-modules-formation.docx
S'appuie sur l'environnement de démonstration (tools/livrables/demo/creer-environnement-demo.sh) et sur le guide de
l'utilisateur ; les règles viennent du manuel de gouvernance (POS-01 à POS-10).
Dépendance : pip install python-docx
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from _docx import Livrable  # noqa: E402

RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
CAPTURES = os.path.join(RACINE, 'docs', 'livrables', 'captures-guide')
SORTIE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(RACINE, 'docs', 'livrables', 'D4-modules-formation.docx')
os.makedirs(os.path.dirname(SORTIE), exist_ok=True)

L = Livrable(
    'Modules de formation',
    "Plans de séance, exercices, questions de contrôle et critères de validation, par profil d'utilisateur",
    'LMASC-D4-FOR', 'Version 0.10 (provisoire, avant pilote) — 22/11/2026',
    'Projet — à valider par le comité de pilotage ; version anglaise à suivre',
)
L.sommaire()

# ---------------------------------------------------------------------------
L.h1('1. Principes')
L.p("La formation est **obligatoire avant la remise des identifiants** (procédure POS-07 du manuel de gouvernance) et se répète à chaque mise à jour importante de la plateforme ou du modèle de données. Elle est organisée par le **Secrétariat technique** pour les profils nationaux et régionaux, et par le **point focal régional** pour les districts et les aires de santé, avec les supports validés par le comité de pilotage : ce document en est la base.")
L.puces([
    "**Un module par profil**, précédé d'un module commun. Une personne suit le module commun et celui de son profil.",
    "**Pratique d'abord** : chaque module fait manipuler la plateforme sur un **environnement de démonstration** peuplé d'agents fictifs, jamais sur le registre réel.",
    "**Validation** : la personne est déclarée formée si elle réussit les exercices et obtient au moins **80 %** aux questions de contrôle ; le résultat est d'abord noté sur la feuille d'émargement (annexe B), puis enregistré dans le **Journal de formation de la plateforme** (une ligne par personne, avec son adresse électronique) : la plateforme refuse de créer le compte tant qu'aucune formation validée n'y figure, sauf dérogation motivée de l'administrateur (POS-05, POS-07).",
    "**Groupes de 15 personnes au plus**, un poste pour deux au maximum, un animateur et un assistant.",
])
L.tableau([
    ['Module', 'Public', 'Durée', 'Supports'],
    ['M0 — Commun', 'Tous les profils', '1 h 30', "Guide de l'utilisateur, parties 2 et 3"],
    ["M1 — Chef d'aire de santé", "Contributeurs (aires de santé)", '3 h', "Guide, partie 4"],
    ['M2 — Équipe cadre de district', 'Équipes cadres de district', '3 h', "Guide, partie 5"],
    ['M3 — Point focal régional', 'DRSP', '1 h 30', "Guide, partie 6"],
    ['M4 — Gestionnaire national', 'DOSTS (gestionnaire, coordination)', '4 h', "Guide, partie 7 ; manuel de procédures"],
    ['M5 — Contrôle qualité et lecture', 'Contrôleurs qualité (CIS), partenaires', '1 h 30', "Guide, parties 8 et 9"],
    ['M6 — Administrateur système', 'Cellule informatique', '3 h', "Manuel de l'administrateur"],
], largeurs=(4.6, 5.1, 1.8, 4.8), taille=9)

L.h2("Préparer l'environnement de démonstration")
L.puces([
    "Le script `tools/livrables/demo/creer-environnement-demo.sh` crée une base de démonstration (`chwml_demo`), une API sur le port 3011 et un compte par profil (`admin.demo`, `systeme.demo`, `region.demo`, `district.demo`, `aire.demo`, `controle.demo`, `partenaire.demo`, tous en `@exemple.cm`). Les mots de passe sont remis par l'animateur le jour de la formation, jamais écrits dans les supports.",
    "Importer ensuite un fichier d'agents fictifs (`tools/import/generer-fichiers-test.py`) avec le compte `admin.demo` : quelques milliers de fiches à des étapes de validation variées suffisent.",
    "Le compte `aire.demo` est limité à une aire de santé, `district.demo` à un district, `region.demo` à une région : les participants constatent que chacun ne voit que son territoire.",
    "**Avant la séance** : vérifier que chaque poste ouvre la plateforme, et préparer au moins une fiche à corriger, une fiche soumise, une fiche enregistrée et une fiche confirmée dans les territoires de démonstration.",
])


def module(code, titre, public, duree, prerequis, objectifs, deroule, exercices, questions, validation):
    L.saut()  # un module par page de début : se distribue et s'imprime séparément
    L.h1(f'{code} — {titre}')
    L.tableau([
        ['Public', public],
        ['Durée', duree],
        ['Pré-requis', prerequis],
    ], entete=False, largeurs=(3.2, 13.1), taille=9)
    L.h2('Objectifs')
    L.p("À la fin du module, la personne sait :")
    L.puces(objectifs)
    L.h2('Déroulé')
    L.tableau([['Durée', 'Séquence']] + deroule, largeurs=(2.2, 14.1), taille=9)
    L.h2('Exercices pratiques (environnement de démonstration)')
    L.puces(exercices, numerotees=True)
    L.h2('Questions de contrôle')
    L.tableau([['Question', 'Réponse attendue']] + questions, largeurs=(8.2, 8.1), taille=9)
    L.p(f"**Validation** : {validation}")


# ---------------------------------------------------------------------------
module('M0', 'Module commun', 'Tous les profils', '1 h 30',
       "Un poste connecté, un compte de démonstration du profil.",
       [
           "se connecter, changer son mot de passe et se déconnecter ;",
           "lire le menu et comprendre pourquoi il varie selon le profil ;",
           "expliquer la chaîne de validation à quatre niveaux et les statuts d'une fiche ;",
           "chercher et filtrer des fiches dans le registre de son territoire ;",
           "travailler hors ligne et synchroniser ;",
           "protéger les données personnelles et signaler un problème.",
       ],
       [
           ['10 min', "Pourquoi un registre national : objectifs, qui voit quoi, territoires (guide 1 et 2.2)."],
           ['15 min', "Se connecter, première connexion, mot de passe, durée de session de 8 heures (guide 2.1) — démonstration puis pratique."],
           ['20 min', "La fiche et la chaîne de validation : Brouillon, Soumise, Enregistrée, Confirmée, Validée, À corriger ; qui agit à chaque étape (guide 3.1) — schéma au tableau."],
           ['20 min', "Rechercher et filtrer le registre ; ouvrir une fiche et ses onglets (guide 3.2) — pratique."],
           ['15 min', "Hors ligne : zone de travail, file d'attente, synchronisation ; ce qui exige une connexion (guide 2.3) — démonstration."],
           ['10 min', "Confidentialité des données, traces d'audit, signalement des problèmes (guide 3.4 et 11)."],
       ],
       [
           "Se connecter avec le compte de démonstration du profil ; repérer le menu, la langue et l'état de la connexion.",
           "Chercher un agent par son nom, puis par son code ASC ; filtrer sur une région et une étape de validation.",
           "Ouvrir une fiche et parcourir les cinq onglets, dont l'Historique.",
           "Ouvrir un écran réservé (par son adresse) et lire le message « Vous n'avez pas accès à cet écran ».",
           "Dans l'écran Synchro, repérer la dernière synchronisation et la file d'attente.",
       ],
       [
           ["Combien de niveaux compte la chaîne de validation ?", "Quatre : saisie à l'aire, district, région, DOSTS. Aucune étape ne peut être sautée."],
           ["Une fiche est « À corriger » : que voit son auteur ?", "Un bandeau rouge avec le motif du rejet ; il corrige puis soumet à nouveau."],
           ["Pourquoi un utilisateur ne voit-il pas les fiches d'une autre aire ?", "Il ne voit que les fiches de son territoire (aire, district ou région selon son rôle)."],
           ["Combien de temps dure une session ?", "8 heures ; ensuite, reconnexion (la saisie de l'appareil est conservée)."],
           ["Citez deux actions qui exigent une connexion.", "Valider ou rejeter une fiche ; exporter ; consulter l'historique."],
           ["Que faire en cas de soupçon de fuite de données ?", "Le signaler immédiatement au service d'assistance et à sa hiérarchie."],
       ],
       "exercices réussis et 5 réponses justes sur 6 au moins.")

module('M1', "Chef d'aire de santé", "Contributeurs (rôle de chef d'aire de santé)", '3 h',
       "Module M0 validé ; compte de démonstration `aire.demo`.",
       [
           "enregistrer un nouvel agent en cinq étapes et le soumettre au district ;",
           "corriger une fiche rejetée à partir du motif ;",
           "signaler un changement de statut d'un agent dans le délai de 30 jours ;",
           "modifier une fiche déjà validée par une demande de modification ;",
           "saisir hors ligne puis synchroniser.",
       ],
       [
           ['20 min', "Rappel du rôle du chef d'aire et des responsabilités de la procédure POS-01 (manuel de procédures)."],
           ['50 min', "Saisie d'un nouvel agent : les cinq étapes, les champs obligatoires, les listes du référentiel, la photo, les catégories (guide 4.1) — démonstration puis saisie guidée."],
           ['20 min', "Soumettre au district ; suivre l'étape de ses fiches dans le registre."],
           ['30 min', "Corriger une fiche rejetée : lire le motif, corriger, soumettre à nouveau (guide 4.2)."],
           ['30 min', "Changement de statut et fiche validée : la demande de modification, le motif, le suivi des demandes (guide 3.3 et 4.3 ; POS-02)."],
           ['30 min', "Saisie hors ligne et synchronisation : enregistrer la zone, saisir une fiche sans réseau, synchroniser (guide 2.3)."],
       ],
       [
           "Saisir un agent fictif complet (nom, naissance, contacts, catégorie, région, district, aire, profession) et enregistrer : la fiche est en Brouillon.",
           "Soumettre la fiche au district et vérifier son nouvel état dans le registre.",
           "Ouvrir la fiche « À corriger » préparée : lire le motif, corriger l'information, enregistrer, soumettre à nouveau.",
           "Sur une fiche validée, changer un numéro de téléphone avec un motif : constater qu'une demande est créée et la retrouver dans « Demandes de modification ».",
           "Couper le réseau du navigateur, saisir une fiche (elle porte la mention « À synchroniser »), rétablir le réseau et synchroniser.",
       ],
       [
           ["Quel bouton envoie la fiche au district ?", "« Soumettre au district »."],
           ["Dans quel délai signale-t-on le décès ou le départ d'un agent ?", "Au plus tard 30 jours après (POS-02)."],
           ["Que se passe-t-il quand on modifie une fiche validée ?", "La modification devient une demande de modification, examinée avant application ; il faut en donner le motif."],
           ["Peut-on modifier une fiche déjà soumise au district ?", "Non : tant qu'elle est en cours de validation, seuls le district, la région ou la DOSTS le peuvent."],
           ["Où choisit-on la région, le district et l'aire de santé ?", "Dans des listes alimentées par le référentiel géographique : on les choisit, on ne les saisit pas."],
           ["Que faire si le district ne traite pas une fiche soumise ?", "Relancer le district : il dispose de 10 jours ouvrables (POS-01)."],
       ],
       "exercices 1 à 4 réussis sans aide et 5 réponses justes sur 6 au moins.")

module('M2', 'Équipe cadre de district', 'Équipes cadres de district', '3 h',
       "Module M0 validé ; compte de démonstration `district.demo`.",
       [
           "retrouver les fiches soumises par les aires et les revoir ;",
           "enregistrer une fiche correcte, rejeter une fiche incorrecte avec un motif exploitable ;",
           "examiner une demande de modification ;",
           "traiter une paire de doublons (fusionner ou écarter) ;",
           "lire les indicateurs de son district.",
       ],
       [
           ['20 min', "Rôle de l'ECD dans la chaîne de validation, délai de 10 jours ouvrables (POS-01), autorisation d'enregistrer en l'absence du chef d'aire."],
           ['50 min', "Revue des fiches soumises : filtre « Soumise », relecture des onglets, Enregistrer ou Rejeter (guide 5.1)."],
           ['30 min', "Écrire un bon motif de rejet : précis, vérifiable, actionnable — exemples et contre-exemples."],
           ['30 min', "Demandes de modification : lire la valeur actuelle et la valeur demandée, accepter ou refuser (guide 5.2 ; POS-02)."],
           ['30 min', "Doublons : lancer un balayage, comparer, fusionner ou écarter (guide 5.3 ; POS-03)."],
           ['20 min', "Tableau de bord du district et exports."],
       ],
       [
           "Filtrer le registre sur l'étape « Soumise » et ouvrir une fiche ; relire ses onglets.",
           "Enregistrer une fiche correcte ; en rejeter une autre avec un motif précis ; vérifier l'effet côté chef d'aire.",
           "Examiner une demande de modification : l'accepter, puis en refuser une autre en motivant le refus.",
           "Lancer un balayage de doublons ; comparer deux fiches d'une paire ; écarter une paire et fusionner une autre (fiches de démonstration).",
           "Lire le tableau de bord du district et cliquer sur un indicateur pour ouvrir la liste correspondante.",
       ],
       [
           ["Que se passe-t-il quand on clique sur « Rejeter » ?", "La fiche revient à son auteur « À corriger » avec le motif saisi (3 caractères au minimum)."],
           ["Quel est le délai de l'ECD pour traiter une fiche soumise ?", "10 jours ouvrables (POS-01)."],
           ["Quelle étape suit l'enregistrement par le district ?", "La confirmation par la région."],
           ["Quand écarte-t-on une paire de doublons ?", "Quand les deux fiches concernent deux personnes différentes."],
           ["Un refus de demande de modification doit-il être motivé ?", "Oui."],
           ["Un ECD voit-il les fiches des autres districts ?", "Non : seulement son district."],
       ],
       "exercices 1 à 4 réussis et 5 réponses justes sur 6 au moins.")

module('M3', 'Point focal régional', 'Points focaux régionaux (DRSP)', '1 h 30',
       "Module M0 validé ; compte de démonstration `region.demo`.",
       [
           "confirmer ou rejeter les fiches enregistrées par les districts de sa région ;",
           "examiner les demandes de modification ;",
           "lire les indicateurs régionaux et les cartes.",
       ],
       [
           ['15 min', "Rôle de la région, troisième étape de la chaîne ; relation avec les districts et la DOSTS."],
           ['30 min', "Confirmer ou rejeter : filtre « Enregistrée », relecture, décision, motif (guide 6.1)."],
           ['20 min', "Demandes de modification de la région et doublons en consultation (guide 6.2)."],
           ['25 min', "Tableaux de bord analytiques et cartes : lire et commenter les indicateurs de la région (guide 7.5)."],
       ],
       [
           "Filtrer sur l'étape « Enregistrée » et confirmer une fiche ; en rejeter une autre avec un motif.",
           "Examiner une demande de modification de la région.",
           "Ouvrir l'écran analytique et repérer trois indicateurs de la région (effectifs, formation, supervision).",
       ],
       [
           ["Que fait « Confirmer » ?", "Fait passer la fiche à la DOSTS pour validation finale."],
           ["Un point focal peut-il valider définitivement une fiche ?", "Non : la validation finale est celle de la DOSTS."],
           ["Où voit-on la répartition des agents de la région ?", "Dans le tableau de bord et dans l'écran analytique."],
           ["Un point focal peut-il fusionner des doublons ?", "Non, il les consulte ; la fusion est faite par le district ou la DOSTS."],
       ],
       "exercices réussis et 3 réponses justes sur 4 au moins.")

module('M4', 'Gestionnaire national', 'DOSTS : gestionnaire, coordination, chargé de la qualité des données', '4 h',
       "Module M0 validé ; compte de démonstration `admin.demo`.",
       [
           "valider ou rejeter définitivement une fiche ;",
           "préparer et lancer un import en masse, en commençant par la simulation ;",
           "créer un compte avec son rôle et son territoire, réinitialiser un mot de passe, désactiver un compte ;",
           "modifier le formulaire de la fiche et régler la gouvernance des attributs ;",
           "lire le journal d'audit, les tableaux de bord et les cartes.",
       ],
       [
           ['20 min', "Le rôle de la DOSTS : validation finale, responsabilités du manuel de gouvernance."],
           ['30 min', "Valider ou rejeter une fiche confirmée ; enchaîner les étapes sans en sauter (guide 7.1)."],
           ['60 min', "Import en masse : modèle, mode, simulation, lecture du rapport, import réel, historique (guide 7.2)."],
           ['50 min', "Comptes, rôles et territoires : création, territoire obligatoire, réinitialisation, désactivation ; accord de la hiérarchie et formation préalable (guide 7.3 ; POS-05, POS-07)."],
           ['40 min', "Outil de collecte et gouvernance des attributs : ajouter un champ, versions, régimes Direct, Approbation, Interdit (guide 7.4 ; POS-04)."],
           ['40 min', "Journal d'audit, tableaux de bord et cartes (guide 7.5)."],
       ],
       [
           "Valider une fiche « Confirmée » ; rejeter une autre avec un motif.",
           "Télécharger le modèle d'import, préparer un petit fichier fictif de quelques lignes avec une erreur volontaire, **simuler** l'import, lire les lignes rejetées, corriger et resimuler.",
           "Créer un compte de chef d'aire de santé : constater que le territoire est exigé ; créer ensuite un compte de district ; réinitialiser un mot de passe ; désactiver un compte.",
           "Ajouter un champ au formulaire, puis le désactiver ; consulter l'historique des versions.",
           "Dans le journal d'audit, retrouver la création de compte et la validation faites pendant la séance.",
       ],
       [
           ["Peut-on valider une fiche qui n'a pas été confirmée par la région ?", "Non : aucune étape ne peut être sautée, même par le gestionnaire national."],
           ["Pourquoi simuler avant d'importer ?", "La simulation contrôle et compte les lignes sans rien écrire ; elle fait voir les rejets avant l'import réel."],
           ["Que devient une fiche importée ?", "Un brouillon, qui suit la chaîne de validation (sauf option « Marquer les fiches comme validées »)."],
           ["Que se passe-t-il si on crée un compte de district sans territoire ?", "La plateforme refuse : sans territoire, le compte verrait tout le pays."],
           ["Que devient un champ désactivé du formulaire ?", "Il disparaît du formulaire ; ses données sont conservées."],
           ["Avant de créer un compte, que faut-il avoir ?", "La demande du responsable hiérarchique et la validation de la formation de la personne (POS-05, POS-07)."],
       ],
       "exercices réussis sans aide et 5 réponses justes sur 6 au moins.")

module('M5', 'Contrôle qualité et lecture', 'Contrôleurs qualité (CIS) et utilisateurs en lecture (partenaires)', '1 h 30',
       "Module M0 validé ; comptes de démonstration `controle.demo` et `partenaire.demo`.",
       [
           "lire les tableaux de bord, les indicateurs de complétude et les cartes ;",
           "(contrôleur) consulter le registre complet, les doublons probables et le journal d'audit ;",
           "(partenaire) comprendre que seules des données agrégées sont accessibles.",
       ],
       [
           ['15 min', "Rôles : contrôle qualité (lecture de l'ensemble du registre, audit) et lecture (données agrégées, sans nom)."],
           ['30 min', "Tableaux de bord et indicateurs : lecture, définitions, filtres par niveau géographique (guide 7.5)."],
           ['20 min', "Cartes de couverture par aire de santé et district."],
           ['25 min', "Contrôleur : registre, complétude (identifiant, GPS, enrôlement, supervision), doublons, journal d'audit ; préparation de l'audit annuel (POS-10)."],
       ],
       [
           "Ouvrir le tableau de bord, puis l'écran analytique ; repérer les taux de complétude des variables clés.",
           "Ouvrir la carte de couverture et changer de niveau géographique.",
           "(Contrôleur) retrouver, dans le registre, les fiches d'un district sans coordonnées GPS ; consulter le journal d'audit.",
           "(Partenaire) ouvrir un écran réservé et lire le message d'accès refusé.",
       ],
       [
           ["Que voit un utilisateur en lecture ?", "Les tableaux de bord, l'écran analytique et les cartes : des données agrégées."],
           ["Un contrôleur qualité peut-il modifier une fiche ?", "Non : il consulte et contrôle."],
           ["Où voit-on qui a modifié une fiche ?", "Dans l'onglet Historique de la fiche et dans le journal d'audit."],
           ["Que recoupe l'audit annuel ?", "Statut actif, lieu de travail, coordonnées et GPS avec les registres physiques, de supervision et la vérification de l'ECD (POS-10)."],
       ],
       "exercices réussis et 3 réponses justes sur 4 au moins.")

module('M6', 'Administrateur système', 'Cellule informatique', '3 h',
       "Un serveur de démonstration ; accès à la ligne de commande ; manuel de l'administrateur.",
       [
           "installer la plateforme et créer les premiers administrateurs ;",
           "sauvegarder, vérifier une sauvegarde et restaurer ;",
           "lire la sonde d'exploitation et appliquer une fiche de dépannage ;",
           "mettre à jour la plateforme et revenir en arrière ;",
           "créer un compte avec son territoire et contrôler les territoires manquants.",
       ],
       [
           ['30 min', "Architecture, secrets, installation de la pile (manuel de l'administrateur, parties 2 à 4)."],
           ['40 min', "Comptes et territoires : création, requête de contrôle, compte verrouillé (parties 6 et 11.3)."],
           ['40 min', "Sauvegarde, vérification mensuelle, restauration (partie 9) — pratique."],
           ['30 min', "Supervision : sonde, journal, disponibilité du mois (partie 10)."],
           ['30 min', "Mise à jour et retour arrière ; incidents et rapport d'incident majeur (parties 8 et 11)."],
           ['10 min', "Rapports de maintenance mensuels (livrable D8)."],
       ],
       [
           "Sur le serveur de démonstration, lancer une sauvegarde, vérifier son empreinte puis la restaurer dans la base jetable avec `restaurer.sh --verifier`.",
           "Créer un administrateur avec `seed:admin`, puis un chef d'aire de santé dans l'écran Utilisateurs ; lancer la requête de contrôle des territoires.",
           "Arrêter l'API volontairement : lire l'alerte de la sonde, appliquer la fiche de dépannage, rétablir.",
           "Générer le bloc de disponibilité du mois à partir d'un journal de sonde fourni.",
       ],
       [
           ["Que contient une sauvegarde complète ?", "La base de données et les photos des agents, avec leurs empreintes."],
           ["Que fait `restaurer.sh --verifier` ?", "Restaure dans une base jetable, compte les agents puis la supprime : la base en service n'est pas touchée."],
           ["Quel est le piège d'un compte de district créé sans territoire ?", "Il voit les fiches de tout le pays ; la plateforme le refuse désormais, mais les comptes anciens se contrôlent par requête."],
           ["Pourquoi créer au moins deux administrateurs ?", "Un administrateur ne peut pas réinitialiser son propre mot de passe."],
           ["Que faire avant une mise à jour ?", "Sauvegarder et noter la version déployée."],
       ],
       "exercices réussis sans aide et 4 réponses justes sur 5 au moins.")

# ---------------------------------------------------------------------------
L.h1('Annexe A. Organisation pratique')
L.tableau([
    ['Avant', 'Pendant', 'Après'],
    ["Inscrire les participants et leur profil ; vérifier l'environnement de démonstration et les comptes ; imprimer le guide de la partie du profil ; préparer les fiches de démonstration à chaque étape ; réserver une salle avec réseau (et prévoir un exercice hors ligne).",
     "Présenter les objectifs ; alterner démonstration et pratique ; faire passer les questions de contrôle sans aide ; noter les difficultés rencontrées (elles alimentent les rapports de maintenance).",
     "Corriger les questions ; enregistrer les résultats dans le Journal de formation de la plateforme (écran « Journal de formation ») ; informer l'administrateur des personnes validées ; planifier un rattrapage pour les autres ; recueillir les questions pour la foire aux questions."],
], largeurs=(5.4, 5.4, 5.5), taille=9)
L.h1("Annexe B. Feuille d'émargement")
L.p("À conserver par l'organisateur : elle prouve la présence et les résultats. Les résultats sont ensuite reportés dans le Journal de formation de la plateforme, que l'administrateur et la plateforme consultent avant de créer un compte (POS-05, POS-07).")
L.tableau([
    ['Nom et prénom', 'Structure', 'Profil', 'Module(s)', 'Date', 'Présent (signature)', 'Exercices réussis', 'Score (%)', 'Validé (oui / non)', 'Formateur'],
    ['', '', '', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', '', '', ''],
], largeurs=(2.6, 1.8, 1.4, 1.4, 1.3, 1.6, 1.5, 1.2, 1.5, 1.5), taille=7.5)
L.p("Une personne non validée peut repasser les questions et les exercices ; la formation est reprise en entier après une mise à jour importante.", italique=True)

L.enregistrer(SORTIE)
print('Écrit :', SORTIE)
