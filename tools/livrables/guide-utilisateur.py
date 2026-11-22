"""Génère le guide de l'utilisateur par profil (livrable D4, version provisoire avant pilote).

Usage :  python tools/livrables/guide-utilisateur.py [sortie.docx]
Défaut : docs/livrables/D4-guide-utilisateur.docx
Les captures viennent de docs/livrables/captures-guide/ (frontend/scripts/capturer-guide-utilisateur.mjs, agents FICTIFS).
Dépendance : pip install python-docx
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from _docx import Livrable  # noqa: E402

RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
CAPTURES = os.path.join(RACINE, 'docs', 'livrables', 'captures-guide')
SORTIE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(RACINE, 'docs', 'livrables', 'D4-guide-utilisateur.docx')
os.makedirs(os.path.dirname(SORTIE), exist_ok=True)

L = Livrable(
    "Guide de l'utilisateur",
    'Utiliser la plateforme LMASC selon votre profil : saisir, valider, suivre et analyser le registre des agents de santé communautaires',
    'LMASC-D4-UTI', 'Version 0.10 (provisoire, avant pilote) — 22/11/2026',
    'Projet — à valider par la DOSTS ; version anglaise à suivre',
)


def fig(nom, legende, largeur=15.8):
    L.image(os.path.join(CAPTURES, nom + '.png'), largeur, legende)


L.sommaire()

# ---------------------------------------------------------------------------
L.h1('1. Comment lire ce guide')
L.p("La plateforme LMASC est le registre national des agents de santé communautaires (ASC). Chaque personne n'y voit que ce que son profil lui permet. Ce guide a donc une partie commune, que tout le monde lit (parties 2 et 3), puis **une partie par profil**. Les captures d'écran ont été prises sur un environnement de démonstration : les noms, numéros et lieux d'agents qui y figurent sont fictifs.")
L.tableau([
    ['Vous êtes…', 'Lisez', 'Ce que vous faites surtout'],
    ["Chef d'aire de santé (contributeur)", 'Parties 2, 3 et 4', "Saisir les fiches des ASC de votre aire, les soumettre au district, les corriger."],
    ["Équipe cadre de district", 'Parties 2, 3 et 5', "Revoir les fiches soumises par les aires, les enregistrer ou les rejeter, traiter les demandes de modification et les doublons."],
    ["Point focal régional (DRSP)", 'Parties 2, 3 et 6', "Confirmer les fiches enregistrées par les districts de la région, suivre les indicateurs."],
    ["Gestionnaire national (DOSTS)", 'Parties 2, 3 et 7', "Valider définitivement les fiches, importer des agents en masse, gérer comptes, formulaire et gouvernance."],
    ["Contrôleur qualité (CIS)", 'Parties 2, 3 et 8', "Consulter l'ensemble du registre, contrôler la qualité, lire le journal d'audit."],
    ["Utilisateur en lecture (partenaire)", 'Parties 2 et 9', "Consulter les tableaux de bord et les cartes (données agrégées)."],
    ["Administrateur système (cellule informatique)", 'Partie 10', "Voir le manuel de l'administrateur."],
], largeurs=(5, 3, 8.3))
L.encadre("Besoin d'aide ?", "Voir la partie 11 : que faire en cas de problème, et comment joindre le service d'assistance.", couleur='E8F5EE')

# ---------------------------------------------------------------------------
L.h1('2. Premiers pas')
L.h2('2.1 Se connecter')
L.puces([
    "Ouvrir l'adresse de la plateforme dans un navigateur récent (Chrome, Edge ou Firefox).",
    "Saisir votre adresse électronique et votre mot de passe, puis valider.",
    "**À la toute première connexion**, la plateforme vous demande de remplacer le mot de passe provisoire reçu : saisir le mot de passe actuel, puis le nouveau (deux fois). Choisissez un mot de passe long, que vous seul connaissez.",
], numerotees=True)
fig('01-connexion', "Écran de connexion")
L.p("Votre session reste ouverte **8 heures** ; au-delà, la plateforme vous demande de vous reconnecter (ce que vous aviez saisi sur l'appareil est conservé). Après plusieurs mots de passe erronés de suite, le compte est bloqué quelques minutes : attendre un quart d'heure ou demander à votre administrateur de réinitialiser le mot de passe.")
L.h2("2.2 Se repérer à l'écran")
L.puces([
    "**Menu à gauche** : il ne montre que les écrans de votre profil. Un écran absent du menu n'est pas accessible : si vous ouvrez son adresse à la main, la plateforme affiche « Vous n'avez pas accès à cet écran ».",
    "**En haut à droite** : l'état de la connexion (« En ligne » ou « Hors ligne »), la langue (FR / EN) et votre nom, avec le code de votre rôle.",
    "**Votre territoire** : vous ne voyez que les fiches de votre aire de santé, de votre district ou de votre région selon votre profil, jamais celles d'un autre territoire.",
])
fig('aire-01-menu-registre', "Menu d'un chef d'aire de santé : Registre ASC et Demandes de modification")
L.h2("2.3 Travailler sans connexion")
L.p("Le registre fonctionne aussi **hors ligne** pour la consultation et la saisie, ce qui sert sur le terrain quand le réseau manque. Tout ce que vous saisissez est gardé sur l'appareil, puis envoyé automatiquement dès le retour du réseau (la mention « À synchroniser » marque ces fiches).")
L.puces([
    "Avant de partir sans réseau, ouvrir l'écran **Synchro** : choisir votre zone de travail (région, département, district), puis « Enregistrer la zone et télécharger ». Seules les fiches téléchargées restent consultables sans réseau.",
    "Au retour du réseau, « Synchroniser maintenant » envoie la file d'attente. L'écran Synchro montre la dernière synchronisation, le nombre de fiches sur l'appareil et ce qui attend d'être envoyé.",
    "**Certaines actions exigent une connexion** : valider ou rejeter une fiche, exporter, consulter l'historique.",
])
fig('aire-10-synchronisation', "Écran Synchro : état, zone de travail hors ligne et file d'attente")

# ---------------------------------------------------------------------------
L.h1('3. Ce que tout le monde doit connaître')
L.h2("3.1 La fiche d'un agent et sa vie")
L.p("Chaque ASC a une **fiche** : identité, contacts, localisation, parcours, formation, supervision, financement. Une fiche passe par une **chaîne de validation à quatre niveaux**, qui garantit qu'elle est relue avant d'être définitive. **Aucune étape ne peut être sautée**, quel que soit le profil.")
L.tableau([
    ['Statut affiché', 'Ce que cela veut dire', 'Qui agit ensuite', 'Action'],
    ['Brouillon', "Fiche saisie, pas encore envoyée", "Chef d'aire de santé (ou district)", '« Soumettre au district »'],
    ['Soumise au district', "Envoyée, en attente de revue par le district", "Équipe cadre de district", '« Enregistrer » ou « Rejeter »'],
    ['Enregistrée (district)', "Revue par le district, en attente de la région", "Point focal régional", '« Confirmer » ou « Rejeter »'],
    ['Confirmée (région)', "Confirmée par la région, en attente de la DOSTS", "Gestionnaire national", '« Valider » ou « Rejeter »'],
    ['Validée', "Fiche définitive", "Plus personne en direct", "Toute modification passe par une demande (3.3)"],
    ['À corriger', "Rejetée avec un motif ; revient à son auteur", "Auteur de la fiche", "Corriger puis « Soumettre au district » à nouveau"],
], largeurs=(3.3, 5.2, 3.9, 3.9), taille=9)
L.p("Tant qu'une fiche est en cours de validation, **son auteur ne peut plus la modifier** : seuls le district, la région ou la DOSTS le peuvent. Un rejet doit toujours dire **ce qu'il faut corriger** (3 caractères au minimum) : l'auteur voit le motif en rouge en haut de la fiche.")
L.h2('3.2 Chercher et filtrer dans le registre')
L.p("L'écran **Registre ASC** liste les fiches de votre territoire, les plus récentes d'abord.")
L.puces([
    "**Recherche** : taper un nom ou un code ASC (exemple `ASC-2026-094013`) dans la barre.",
    "**Filtres rapides** au-dessus de la liste : région, sexe, tranche d'âge, statut.",
    "**Plus de filtres** : département, district, aire de santé, niveau d'éducation, catégorie, contrat, besoin de renforcement, étape de validation, date d'enregistrement…",
    "**Tri** : trier par un ou plusieurs critères (région, nom, code…).",
    "**Exporter** : télécharge la liste filtrée (connexion nécessaire). Les exports contiennent des données personnelles : voir 3.4.",
])
fig('district-04-filtres', "Registre ASC avec les filtres détaillés ouverts")
L.h2("3.3 Modifier une fiche déjà validée : la demande de modification")
L.p("Une fiche validée n'est plus modifiable directement. Si une information doit changer (nouveau téléphone, nouveau statut…), ouvrez la fiche, cliquez sur **Modifier**, changez la valeur et **expliquez le motif** (champ « Motif de la demande ») : la plateforme crée une **demande de modification** au lieu de changer la fiche. Un responsable l'examine ensuite : si elle est acceptée, la valeur est appliquée ; si elle est refusée, elle ne l'est pas (le refus est toujours motivé). Vous suivez vos demandes dans l'écran **Demandes de modification** (statuts : Soumise, En revue, Acceptée, Refusée) et pouvez modifier une demande tant qu'elle n'est pas examinée.")
L.h2('3.4 Protéger les données')
L.puces([
    "Les fiches contiennent des **données personnelles** (CNI, téléphone, photo). Ne les partagez qu'avec les personnes habilitées, et pas par messagerie non protégée.",
    "Ne communiquez jamais votre mot de passe ; ne laissez pas votre session ouverte sur un poste partagé (déconnectez-vous).",
    "Toute création, modification, validation ou fusion est **tracée** avec votre nom et l'heure.",
])

# ---------------------------------------------------------------------------
L.h1("4. Chef d'aire de santé (contributeur)")
L.p("Vous êtes l'autorité habilitée à enregistrer un ASC de votre aire ; en votre absence, le chef de district peut le faire. Vous voyez les fiches de votre aire.")
fig('aire-02-registre', "Registre d'un chef d'aire de santé : les fiches de son aire")
L.h2('4.1 Enregistrer un nouvel agent')
L.puces([
    "Dans **Registre ASC**, cliquer sur « Nouvel ASC ».",
    "Remplir le formulaire en **cinq étapes**, avec « Suivant » et « Précédent ». Les champs marqués d'un astérisque sont obligatoires (le nom complet, la région de résidence). Les listes (région, district, aire de santé…) viennent du référentiel : on les choisit, on ne les tape pas.",
    "À la dernière étape, cliquer sur « Enregistrer » : la fiche est créée en **Brouillon**.",
    "Ouvrir la fiche et cliquer sur « **Soumettre au district** » pour l'envoyer en revue.",
], numerotees=True)
L.tableau([
    ['Étape', 'Contenu'],
    ['1. Identification', "État civil, contacts, photo, catégories d'ASC (ASCp, ACCRA, relais communautaire, etc.)."],
    ['2. Localisation', "Région, département, district, arrondissement, commune, aire de santé, quartier ; formation sanitaire de rattachement ; zone d'intervention ; position du domicile."],
    ['3. Background', "Niveau d'éducation, profession, lieu de travail, compétences informatiques et linguistiques."],
    ['4. Formation', "Année d'enrôlement, modules suivis, équipements et intrants reçus, besoins de renforcement."],
    ['5. Suivi et financement', "Statut de l'agent, supervision, contrat et motivation, activités menées, difficultés rencontrées."],
], largeurs=(4, 12.3), taille=9)
fig('aire-05-saisie-etape1', "Formulaire de saisie, étape 1 sur 5 : identification")
fig('aire-06-saisie-etape2', "Étape 2 : localisation (listes issues du référentiel géographique)")
L.p("La plateforme **vérifie les règles de saisie** (formats, doublons possibles) et signale les erreurs avant l'enregistrement. Si le réseau manque, la fiche est gardée sur l'appareil et envoyée plus tard (2.3).")
L.h2('4.2 Corriger une fiche rejetée')
L.p("Une fiche rejetée par le district apparaît avec l'étiquette « **À corriger** » et un bandeau rouge qui indique le **motif du rejet**. Cliquer sur « Modifier », corriger ce qui est demandé, enregistrer, puis cliquer à nouveau sur « Soumettre au district » : la fiche repart pour une nouvelle revue.")
fig('aire-03-fiche-a-corriger', "Fiche à corriger : le motif du rejet s'affiche en rouge")
L.h2("4.3 Suivre vos fiches et signaler un changement")
L.puces([
    "L'étiquette de chaque fiche dans le registre indique son étape (Brouillon, Soumise, Enregistrée, Confirmée, Validée).",
    "Un changement de situation d'un agent (inactivité, décès, départ) se signale **dans un délai maximum de 30 jours** (procédure POS-02 du manuel de gouvernance) : modifier le statut dans la fiche ; si elle est validée, la modification passe par une demande (3.3) avec la justification et, si possible, un document probant.",
    "Le district dispose de **10 jours ouvrables** pour demander des corrections ou enregistrer la fiche (POS-01) : si une fiche reste « Soumise » plus longtemps, relancez votre district.",
])
L.h2('4.4 Ce que vous ne pouvez pas faire')
L.p("Valider, confirmer ou enregistrer une fiche ; importer des fichiers ; voir les fiches des autres aires ; modifier une fiche en cours de validation. Ces actions relèvent d'autres profils.")

# ---------------------------------------------------------------------------
L.h1('5. Équipe cadre de district')
L.p("Vous voyez les fiches de votre district. Votre rôle central est la **revue** des fiches soumises par les aires de santé.")
fig('district-01-tableau-de-bord', "Tableau de bord d'un district : chiffres de son territoire")
L.h2('5.1 Revoir une fiche soumise')
L.puces([
    "Dans **Registre ASC**, filtrer sur l'étape de validation « Soumise » (Plus de filtres) pour voir les fiches à traiter.",
    "Ouvrir la fiche et la relire (onglets Identification, Background, Formation, Suivi et financement).",
    "Si elle est correcte : cliquer sur « **Enregistrer** » puis confirmer. La fiche passe à l'étape Région.",
    "Si elle est incorrecte : cliquer sur « **Rejeter** », écrire précisément ce qu'il faut corriger, puis confirmer. La fiche revient à son auteur avec votre motif.",
], numerotees=True)
fig('district-02-fiche-soumise', "Fiche soumise : le district peut Enregistrer, Rejeter ou Modifier")
L.p("Vous disposez de **10 jours ouvrables** pour traiter une fiche soumise (POS-01). Vous pouvez aussi créer et modifier des fiches vous-même ; en cas d'absence du chef d'aire, vous pouvez enregistrer un ASC à sa place.")
L.h2('5.2 Traiter les demandes de modification')
L.p("L'écran **Demandes de modification** liste les demandes portant sur les fiches validées de votre district. Ouvrir une demande avec « Examiner », comparer la valeur actuelle et la valeur demandée, lire le motif, puis **accepter** ou **refuser** (un refus se motive).")
fig('district-05-demandes', "Demandes de modification : filtres par statut et par type")
L.h2('5.3 Traiter les doublons')
L.p("L'écran **Doublons** liste les paires de fiches qui se ressemblent (la colonne « Critères concordants » indique pourquoi). Le bouton « Lancer un balayage » recherche de nouveaux cas. Pour chaque paire : **fusionner** les deux fiches (si c'est le même agent) ou **écarter** la paire (si ce sont deux personnes). Une fusion est tracée au journal d'audit : bien comparer les deux fiches avant de fusionner (procédure POS-03).")
fig('district-06-doublons', "Écran Doublons")

# ---------------------------------------------------------------------------
L.h1('6. Point focal régional (DRSP)')
L.p("Vous voyez les fiches de votre région. Vous êtes la **troisième étape** de la chaîne de validation.")
L.h2('6.1 Confirmer ou rejeter une fiche enregistrée')
L.puces([
    "Dans **Registre ASC**, filtrer sur l'étape « Enregistrée » pour voir les fiches enregistrées par les districts de votre région.",
    "Ouvrir la fiche : cliquer sur « **Confirmer** » si elle est correcte (elle passe à la DOSTS), ou « **Rejeter** » en indiquant le motif (elle revient à son auteur).",
], numerotees=True)
fig('region-02-fiche-enregistree', "Fiche enregistrée par le district : la région peut Confirmer ou Rejeter")
L.h2('6.2 Autres écrans')
L.puces([
    "**Tableau de bord** et **Tableaux de bord analytiques** : les indicateurs de votre région (effectifs, répartition, couverture, formation, supervision…) ; voir la partie 7.5.",
    "**Demandes de modification** : vous pouvez examiner, accepter ou refuser les demandes de votre région.",
    "**Doublons** : consultation de la file ; la fusion est faite par le district ou la DOSTS.",
    "**Journal de formation** : vous y enregistrez les formations que vous organisez pour les districts et les aires de santé (POS-07), voir 7.6.",
    "**Alerte du tableau de bord** : un bandeau jaune signale les fiches qui attendent une étape de validation depuis plus de 10 jours ouvrables ; un clic ouvre la liste de ces fiches dans le registre.",
])
fig('region-03-analytique', "Tableaux de bord analytiques")

# ---------------------------------------------------------------------------
L.h1('7. Gestionnaire national (DOSTS)')
L.p("Vous voyez l'ensemble du registre et disposez de tous les écrans. Votre rôle propre : la **validation finale**, l'**import en masse**, la gestion des **comptes**, du **formulaire** et de la **gouvernance**.")
L.h2('7.1 Valider définitivement une fiche')
L.p("Une fiche à l'étape « Confirmée (région) » attend votre décision. Ouvrir la fiche : « **Valider** » la rend définitive ; « **Rejeter** » la renvoie à son auteur avec votre motif. Vous pouvez enchaîner vous-même les étapes précédentes, mais **une par une** : aucune étape ne peut être sautée.")
fig('gest-02-fiche-confirmee', "Fiche confirmée par la région : la DOSTS peut Valider ou Rejeter")
L.h2("7.2 Importer des agents en masse")
L.p("L'écran **Import des agents** crée ou met à jour des fiches à partir d'un fichier Excel ou CSV (60 000 lignes et 30 Mo au plus).")
L.puces([
    "Télécharger le **modèle** si besoin, remplir le fichier (une ligne par agent ; les colonnes sont reconnues par leur intitulé).",
    "Glisser le fichier dans la zone de dépôt et choisir le **mode** : « Créer ou mettre à jour » (rejouable sans doublon), « Création seulement » ou « Mise à jour seulement ».",
    "Laisser **« Simuler d'abord »** activé et cliquer sur « Simuler l'import » : la plateforme contrôle et compte les lignes sans rien écrire, et signale les lignes rejetées et les avertissements.",
    "Corriger le fichier si nécessaire, puis refaire la simulation. Quand le résultat convient, désactiver la simulation et lancer l'import réel. Il se poursuit en arrière-plan (comptez 25 à 35 minutes pour 38 000 lignes) ; l'écran montre l'avancement et garde l'historique des imports.",
], numerotees=True)
fig('gest-04-import', "Import des agents : fichier, mode et historique des imports")
L.p("Les fiches importées restent des **brouillons** et suivent la chaîne de validation, sauf si vous cochez « Marquer les fiches comme validées » (reprise d'une base déjà validée par la DOSTS ; option réservée au droit de validation finale). Une fiche validée n'est plus modifiée par un import. Faites une sauvegarde avant tout import réel (voir le manuel de l'administrateur) et lisez le détail des règles dans la documentation de l'import.")
L.h2('7.3 Comptes, rôles et territoires')
L.p("Menu **Utilisateurs** : créer un compte, réinitialiser un mot de passe, désactiver un compte, ajouter ou retirer un rôle. **Pour les rôles de région, de district et d'aire, il faut choisir le territoire** (région, puis district, puis aire de santé) : sans territoire, le compte verrait tout le pays, et la plateforme refuse l'enregistrement. Le détail et les consignes de sécurité sont dans le manuel de l'administrateur (partie 6) ; la création d'un compte ne se fait qu'après la formation de la personne (POS-07) et sur demande de son responsable hiérarchique (POS-05).")
L.p("**La formation est vérifiée à la création** : la plateforme cherche, au Journal de formation, une formation validée pour l'adresse électronique saisie, et refuse de créer le compte s'il n'y en a pas. Enregistrez d'abord la formation (7.6). Dans un cas exceptionnel, le champ **« Dérogation à la formation préalable »** permet de créer le compte en motivant la décision (au moins 15 caractères) ; la dérogation est inscrite au journal.")
L.p("L'écran Utilisateurs affiche la **dernière connexion** de chaque compte. Une étiquette rouge **« Sans connexion depuis plus de 90 jours »** signale les comptes actifs qui ne se sont pas connectés depuis trois mois (un compte jamais utilisé compte depuis sa création) : filtrez sur cette étiquette chaque mois, puis maintenez le compte avec l'accord du responsable ou désactivez-le (POS-05).")
fig('gest-06-creation-compte-territoire', "Création d'un compte : le territoire est exigé pour le rôle de chef d'aire de santé")
L.h2('7.4 Outil de collecte et gouvernance des attributs')
L.puces([
    "**Outil de collecte** : ajouter, modifier ou désactiver des champs et des listes de valeurs de la fiche, sans développeur. Chaque changement crée une version consultable (onglet « Historique des versions »). Les champs de base (identité, catégorie, statut, localisation, validation) sont protégés. Toute demande de changement du formulaire est approuvée au préalable par le comité de pilotage (POS-04).",
    "**Gouvernance des attributs** : pour chaque champ, choisir le régime de modification : « Direct » (modifiable sans approbation, même sur une fiche validée), « Approbation » (toute modification passe par une demande examinée) ou « Interdit ».",
])
fig('gest-08-outil-de-collecte', "Outil de collecte : champs ajoutés, champs de base et historique des versions")
L.h2('7.5 Tableaux de bord, cartes et journal d\'audit')
L.puces([
    "**Tableau de bord** : chiffres clés (total, actifs, fiches validées, à valider, contractualisés, besoin de renforcement), répartition par région, par sexe et par âge ; cliquer sur un indicateur ouvre la liste correspondante.",
    "**Tableaux de bord analytiques** : indicateurs détaillés (catégories, contrats, complétude des données, formation par module, équipements, activités, supervision) avec cartes par région, département, arrondissement ou district.",
    "**Analyse géospatiale** : cartes de couverture des ASC par aire de santé et par district.",
    "**Journal d'audit** : qui a fait quoi et quand sur les comptes, les rôles et les fiches ; filtres par entité, opération, utilisateur et période ; « Voir » ouvre le détail de l'opération.",
])
fig('gest-01-tableau-de-bord', "Tableau de bord national, avec le bandeau d'alerte des fiches en attente depuis plus de 10 jours ouvrables")
fig('gest-10-audit', "Journal d'audit")

# ---------------------------------------------------------------------------
L.h2('7.6 Journal de formation et journal des incidents')
L.p("Deux registres du manuel de gouvernance sont tenus dans la plateforme. Le **Journal de formation** est tenu par le gestionnaire national et par le point focal régional, qui y enregistrent les formations ; l'administrateur système, qui crée les comptes, le consulte sans pouvoir y écrire, pour que le contrôle reste indépendant. Le **Journal des incidents** est tenu par le gestionnaire national et par l'administrateur système. Le contrôleur qualité consulte les deux.")
L.p("**Journal de formation (POS-07).** Menu **Journal de formation**, bouton **Enregistrer une formation** : une ligne par personne formée (nom, **adresse électronique**, profil visé, structure d'origine si elle est extérieure au MINSANTE, organisateur, date de la session, modules suivis, résultat « Validée » ou « Non validée »). L'adresse doit être celle qui servira à créer le compte. Le journal ne se modifie pas : une erreur se corrige par une nouvelle ligne, et c'est la **ligne la plus récente** de la personne qui fait foi (une ligne « Non validée » saisie après une validation faite par erreur l'annule).")
fig('gest-13-journal-formation', "Journal de formation : une ligne par personne formée ; les dérogations apparaissent en orange")
L.p("**Journal des incidents (POS-08).** Menu **Journal des incidents**. Le canal désigné pour signaler un incident est rappelé en haut de l'écran (s'il n'est pas renseigné, un avertissement le dit). Pour chaque incident signalé :")
L.puces([
    "**Enregistrer l'incident** (titre, description, catégorie, personne qui l'a signalé, et **date et heure de réception du signalement**, qui est le point de départ des délais) : il reçoit une référence INC-AAAA-NNNN.",
    "**Accuser réception** et le classer **Critique** (perte de données, indisponibilité, faille de sécurité) ou **Standard** : l'accusé de réception est dû sous 72 heures.",
    "**Transmettre** au fournisseur de la plateforme si la cellule informatique ne peut pas le résoudre (informer par ailleurs le coordinateur national : la plateforme n'en garde pas trace), ou **Résoudre** en notant la résolution : un incident critique doit être résolu ou transmis sous 72 heures, un incident standard doit être **résolu** sous 5 jours (une transmission au fournisseur ne suffit pas).",
    "Les échéances s'affichent pour chaque incident et la mention **En retard** apparaît en rouge dès qu'une échéance est dépassée. Après la réunion de gouvernance trimestrielle, **Marquer examiné**.",
], numerotees=True)
fig('gest-14-journal-incidents', "Journal des incidents (données de démonstration) : échéances en rouge quand elles sont dépassées ; ici, aucun canal de signalement n'est encore renseigné")
L.h1('8. Contrôleur qualité (CIS)')
L.p("Vous consultez **l'ensemble du registre** pour contrôler la qualité des données, sans le modifier. Votre menu : Tableau de bord, Tableaux de bord analytiques, Analyse géospatiale, Registre ASC, Demandes de modification, Doublons, Journal d'audit, Journal de formation et Journal des incidents (ces deux derniers en consultation, pour préparer la réunion de gouvernance trimestrielle).")
L.puces([
    "**Registre ASC** : recherche et filtres comme en 3.2, avec les données nominatives visibles pour le contrôle.",
    "**Doublons** : consultation de la file des doublons probables et lancement d'un balayage ; la fusion est faite par le district ou la DOSTS.",
    "**Journal d'audit** : suivi des opérations (partie 7.5).",
    "**Indicateurs de qualité** : l'écran analytique contient les taux de complétude des variables clés (identifiant unique, GPS, année d'enrôlement, date de supervision).",
])
L.p("L'audit annuel des données de terrain (POS-10) s'appuie sur ces écrans : recouper statut actif, lieu de travail et coordonnées avec les registres physiques ; les divergences sont corrigées par le chef d'aire concerné dans les 30 jours, sous réserve de validation du district.")

# ---------------------------------------------------------------------------
L.h1('9. Utilisateur en lecture (partenaire)')
L.p("Vous consultez des **données agrégées** (aucune donnée nominative). Votre menu : Tableau de bord, Tableaux de bord analytiques et Analyse géospatiale. Les autres écrans ne vous sont pas accessibles.")
fig('lecture-01-tableau-de-bord', "Tableau de bord d'un utilisateur en lecture : trois écrans, sans registre nominatif")
L.p("Si vous ouvrez par erreur un écran réservé, la plateforme affiche « Vous n'avez pas accès à cet écran » : c'est normal. Pour obtenir un accès plus large, la demande passe par le Secrétariat technique (partage de données, POS-06).")
fig('lecture-02-acces-refuse', "Écran réservé ouvert sans le droit correspondant", largeur=11)

# ---------------------------------------------------------------------------
L.h1('10. Administrateur système')
L.p("L'administrateur système gère les comptes techniques, les rôles et les référentiels, mais n'a pas accès aux fiches nominatives. Il tient le **Journal des incidents**, consulte le **Journal de formation** sans pouvoir y écrire (partie 7.6) et suit les comptes sans connexion depuis plus de 90 jours (partie 7.3). Ses procédures (installation, sauvegarde, supervision, incidents) sont dans le **manuel de l'administrateur**.")

# ---------------------------------------------------------------------------
L.h1("11. En cas de problème")
L.tableau([
    ['Situation', 'Que faire'],
    ["Je ne peux pas me connecter", "Vérifier l'adresse et le mot de passe. Après plusieurs erreurs, attendre un quart d'heure. Si le mot de passe est perdu, demander sa réinitialisation à l'administrateur."],
    ["La plateforme dit « Votre session a expiré »", "Se reconnecter : ce qui était saisi sur l'appareil est conservé et sera envoyé."],
    ["Je n'ai pas le réseau", "Continuer à travailler : la saisie est gardée sur l'appareil. Au retour du réseau, ouvrir l'écran Synchro et synchroniser."],
    ["Un bouton ou un écran manque", "Votre profil n'y a pas droit. Si vous pensez que c'est une erreur, demandez à votre responsable hiérarchique de saisir l'administrateur."],
    ["Une fiche est « Soumise » depuis longtemps", "Relancer le district (délai de 10 jours ouvrables). Le tableau de bord signale par un bandeau jaune les fiches en attente depuis plus de 10 jours ouvrables."],
    ["Le compte d'un nouvel utilisateur est refusé : « Aucune formation validée… »", "Enregistrer d'abord sa formation dans le Journal de formation, avec la même adresse électronique (partie 7.6)."],
    ["Je vois un résultat inattendu ou une erreur", "Noter l'écran, l'heure et le message, faire une capture d'écran, et le signaler au service d'assistance."],
    ["Je soupçonne un problème de sécurité (compte utilisé par un tiers, fuite de données)", "Le signaler **immédiatement** au service d'assistance et à votre responsable ; en cas de violation de données, le district ou le point focal régional notifie le Secrétariat technique sous 24 heures."],
], largeurs=(5.5, 10.8))
L.p("**Service d'assistance** : tout incident (échec de connexion, erreur de saisie, comportement inattendu, problème de sécurité) se signale au service d'assistance par le canal désigné : **[adresse électronique ou système de tickets : à renseigner à la livraison]**. L'administrateur accuse réception dans les 72 heures (décomptées en heures calendaires) ; un incident critique (perte de données, plateforme indisponible, faille de sécurité) est résolu ou transmis au fournisseur dans les 72 heures, un incident standard est résolu dans les 5 jours (POS-08).")

# ---------------------------------------------------------------------------
L.h1('Annexe. Petit lexique')
L.tableau([
    ['Terme', 'Sens'],
    ['ASC', "Agent de santé communautaire."],
    ['Fiche', "Dossier d'un ASC dans le registre."],
    ['Aire de santé / District / Région', "Découpage sanitaire : l'aire est la plus petite unité, le district en regroupe plusieurs, la région plusieurs districts."],
    ['DOSTS', "Direction du ministère de la Santé publique responsable du registre : le gestionnaire national en relève."],
    ['Chaîne de validation', "Les quatre niveaux par lesquels passe une fiche : saisie à l'aire, district, région, DOSTS."],
    ['Demande de modification', "Demande de changement d'une fiche déjà validée, examinée avant d'être appliquée."],
    ['Doublon', "Deux fiches qui concernent probablement la même personne."],
    ['Brouillon', "Fiche enregistrée mais pas encore soumise."],
    ['Synchronisation', "Envoi au serveur de ce qui a été saisi hors ligne."],
    ['CNI', "Carte nationale d'identité."],
    ['POS', "Procédure opérationnelle standard du manuel de gouvernance (POS-01 à POS-10)."],
], largeurs=(4.5, 11.8), taille=9)

L.enregistrer(SORTIE)
print('Écrit :', SORTIE)
