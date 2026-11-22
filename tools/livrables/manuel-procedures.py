"""Génère le manuel de procédures (procédures opérationnelles standard, livrable D4, version provisoire avant pilote).

Usage :  python tools/livrables/manuel-procedures.py [sortie.docx]
Défaut : docs/livrables/D4-manuel-procedures.docx
Source des règles : manuel de gouvernance LMASC (POS-01 à POS-10, docs/LMASC Gouvernance Suivi Evaluation dernière version.docx).
Dépendance : pip install python-docx
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from _docx import Livrable  # noqa: E402

RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SORTIE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(RACINE, 'docs', 'livrables', 'D4-manuel-procedures.docx')
os.makedirs(os.path.dirname(SORTIE), exist_ok=True)

L = Livrable(
    'Manuel de procédures',
    "Procédures opérationnelles standard de la plateforme LMASC : usage, gouvernance et exploitation",
    'LMASC-D4-POS', 'Version 0.10 (provisoire, avant pilote) — 22/11/2026',
    'Projet — à valider par le comité de pilotage ; version anglaise à suivre',
)
L.sommaire()

# ---------------------------------------------------------------------------
L.h1('1. Objet')
L.p("Ce manuel décrit, pas à pas, **comment on fait** dans la plateforme LMASC ce que le manuel de gouvernance décide : les procédures opérationnelles standard (POS-01 à POS-10). Il ne remplace pas ce dernier : il en reprend les règles (responsables, délais) et indique, pour chacune, les gestes dans la plateforme, la trace qui en reste et, le cas échéant, ce que la plateforme ne fait pas encore. Les gestes de détail à l'écran sont dans le **guide de l'utilisateur** ; l'installation et l'exploitation technique dans le **manuel de l'administrateur**.")
L.encadre('Statut.', "Version provisoire avant le pilote. Les règles citées sont celles du manuel de gouvernance dans sa dernière version ; les points où la plateforme ne couvre pas encore une règle sont réunis en partie 4 et à décider avec la DOSTS.")
L.h2('Les procédures')
L.tableau([
    ['Code', 'Procédure', 'Responsable', 'Délai', 'Partie'],
    ['POS-01', "Enregistrement d'un nouvel ASC", "Chef d'aire, puis ECD, région, DOSTS", "ECD : 10 jours ouvrables", '2.1'],
    ['POS-02', "Mise à jour du statut d'un ASC", "Chef d'aire, puis ECD", "30 jours maximum après le changement", '2.2'],
    ['POS-03', 'Déduplication', 'Secrétariat technique, ECD', "En continu", '2.3'],
    ['POS-04', "Changement du modèle de données", "Secrétariat technique après accord du comité de pilotage", "Selon calendrier du comité", '2.4'],
    ['POS-05', 'Gestion des accès utilisateurs', "Administrateur, sur demande de la hiérarchie", "5 jours ouvrables ; départ signalé sous 10 jours ouvrables", '2.5'],
    ['POS-06', 'Demande de partage de données', "Secrétariat technique, comité de pilotage, cellule informatique", "Comité : 30 jours calendaires", '2.6'],
    ['POS-07', 'Formation des nouveaux utilisateurs', "Secrétariat technique (national, régional) ; point focal régional (districts, aires)", "Avant la remise des identifiants", '2.7'],
    ['POS-08', "Service d'assistance et support technique", "Administrateur (cellule informatique)", "Accusé de réception 72 h ouvrables ; critique 72 h ; standard 5 jours", '2.8'],
    ['POS-09', "Intégration d'API", "Cellule informatique, comité de pilotage", "Test d'au moins 15 jours en préproduction", '2.9'],
    ['POS-10', 'Audit annuel des données', "Secrétariat technique, CIS, points focaux régionaux", "Divergences corrigées sous 30 jours", '2.10'],
    ['PT-01 à PT-05', "Procédures techniques d'exploitation", "Administrateur système", "Voir partie 3", '3'],
], largeurs=(1.9, 4.6, 4.4, 3.9, 1.5), taille=8.5)


def pos(code, titre, responsable, declencheur, delai, etapes, trace, ecart=None):
    L.h2(f'{code} — {titre}')
    L.tableau([
        ['Responsable', responsable],
        ['Déclencheur', declencheur],
        ['Délai', delai],
        ['Trace dans la plateforme', trace],
    ], entete=False, largeurs=(3.8, 12.5), taille=9)
    L.puces(etapes, numerotees=True)
    if ecart:
        L.encadre('Écart avec la plateforme.', ecart)


# ---------------------------------------------------------------------------
L.h1("2. Procédures d'usage et de gouvernance")
pos('POS-01', "Enregistrement d'un nouvel ASC",
    "Chef d'aire de santé (saisie), équipe cadre de district (revue), point focal régional (confirmation), DOSTS (validation)",
    "Un nouvel agent exerce dans l'aire de santé.",
    "L'ECD dispose de 10 jours ouvrables pour demander des corrections ou enregistrer.",
    [
        "Le **chef d'aire** saisit la fiche complète (« Nouvel ASC », cinq étapes, champs obligatoires renseignés). La plateforme contrôle les formats et signale les doublons possibles avant l'enregistrement. La fiche est créée en Brouillon.",
        "Le chef d'aire **soumet** la fiche au district (« Soumettre au district »).",
        "L'**ECD** relit la fiche. Correcte : « Enregistrer ». Incorrecte : « Rejeter » avec un motif précis ; la fiche revient à son auteur (« À corriger »), qui corrige et soumet à nouveau.",
        "Le **point focal régional** confirme (« Confirmer ») ou rejette avec motif.",
        "La **DOSTS** valide (« Valider ») ou rejette avec motif. La fiche est alors définitive.",
    ],
    "Statut de la fiche et motifs de rejet sur la fiche ; historique complet (qui, quoi, quand) dans l'onglet Historique et dans le journal d'audit. Le **tableau de bord** affiche une alerte (« fiches en attente de validation depuis plus de 10 jours ouvrables ») qui ouvre la liste de ces fiches dans le registre ; le décompte part de la date d'entrée de la fiche dans son statut actuel (jours ouvrables du lundi au vendredi, jours fériés non déduits). Le décompte vaut pour les trois étapes (district, région, DOSTS), alors que le manuel ne fixe le délai que pour le district ; pour les fiches antérieures à cette version, il part de leur dernière modification.",
    "Le manuel prévoit une **relance automatique** des fiches non traitées dans le délai : la plateforme n'en envoie pas à cette version. Le suivi se fait par le filtre « Étape de validation » du registre (district : Soumise ; région : Enregistrée ; DOSTS : Confirmée) et par une relance humaine (partie 4).")
pos('POS-02', "Mise à jour du statut d'un ASC",
    "Chef d'aire de santé (signalement), équipe cadre de district (revue)",
    "Un agent devient inactif, décède ou quitte ses fonctions.",
    "Signalement au plus tard 30 jours après le changement.",
    [
        "Le **chef d'aire** ouvre la fiche et clique sur « Modifier ». Il change le **statut** de l'agent (Actif, Inactif, Décédé) et renseigne la date d'effet.",
        "Si la fiche est **validée**, la modification ne s'applique pas directement : elle devient une **demande de modification**. Le chef d'aire explique le motif dans le champ prévu et joint, si possible, la référence d'un document probant.",
        "L'**ECD examine** la demande dans l'écran « Demandes de modification » : il l'accepte ou la refuse (refus motivé).",
        "Une fois acceptée, la valeur est appliquée ; l'ancien statut reste dans l'historique.",
    ],
    "Demande de modification (statut Soumise, En revue, Acceptée, Refusée) ; historique des valeurs de la fiche ; aucune suppression physique.")
pos('POS-03', 'Déduplication',
    "Secrétariat technique (organisation), équipe cadre de district (traitement), contrôleur qualité (consultation)",
    "En continu : à chaque balayage, et à l'import d'un fichier.",
    "En continu.",
    [
        "Dans l'écran **Doublons**, lancer un balayage (« Lancer un balayage ») : la plateforme dresse la liste des paires de fiches qui se ressemblent et indique les critères concordants.",
        "Pour chaque paire à examiner, **comparer** les deux fiches (identité, naissance, téléphone, CNI, aire de santé).",
        "Si c'est le même agent : **fusionner** (droit de l'ECD et de la DOSTS). Sinon : **écarter** la paire pour qu'elle ne soit plus proposée.",
        "Après un import en masse, relancer un balayage et traiter les nouvelles paires.",
    ],
    "Liste des paires (filtre « À examiner ») et leur sort ; fusion tracée au journal d'audit.")
pos('POS-04', 'Changement du modèle de données',
    "Secrétariat technique, après approbation du comité de pilotage",
    "Besoin d'ajouter ou de retirer un champ de la fiche, ou de modifier une liste de valeurs.",
    "Selon le calendrier du comité de pilotage.",
    [
        "Le demandeur adresse **par écrit** sa demande au Secrétariat technique (champ concerné, motif, liste de valeurs).",
        "Le Secrétariat technique la soumet au **comité de pilotage** ; l'accord est consigné.",
        "Après accord, le gestionnaire national modifie le formulaire dans l'écran **Outil de collecte** (ajouter, modifier ou désactiver un champ ou une liste). Un champ désactivé disparaît du formulaire mais ses données sont conservées.",
        "Chaque changement **crée une version** du formulaire (onglet « Historique des versions »). Pour décider si un champ se modifie directement ou par demande, ajuster le régime dans **Gouvernance des attributs**.",
        "Informer les utilisateurs et organiser une remise à niveau (POS-07) si le changement est important.",
    ],
    "Version du formulaire horodatée ; régime des attributs affiché dans l'écran de gouvernance.")
pos('POS-05', 'Gestion des accès utilisateurs',
    "Administrateur (création, modification, suspension) ; responsable hiérarchique (demande)",
    "Arrivée, départ, changement de poste, inactivité prolongée, ou remplacement d'un point focal.",
    "L'administrateur traite la demande sous 5 jours ouvrables ; le responsable signale un départ ou un changement de poste sous 10 jours ouvrables.",
    [
        "Le **responsable hiérarchique** adresse la demande à l'administrateur : coordinateur national pour les profils nationaux et régionaux, équipe cadre de district pour les profils de district et d'aire de santé. Pour une structure non prévue par le cadre de gouvernance, l'accès est soumis au comité technique.",
        "L'administrateur vérifie que la **formation** de la personne est validée dans le **Journal de formation** (POS-07), puis crée le compte (écran Utilisateurs) : identité, mot de passe provisoire, **rôle** et, pour un rôle de région, de district ou d'aire, le **territoire**. La plateforme refuse la création si aucune formation validée n'est enregistrée pour l'adresse électronique saisie ; une **dérogation motivée**, inscrite elle aussi au journal avec sa justification, permet de passer outre. Le journal est un **contrôle, non une preuve** : toute personne qui peut y écrire (gestionnaire national, point focal régional) engage sa responsabilité, chaque ligne porte le nom de son auteur, et l'administrateur système, qui crée les comptes, ne peut pas y écrire.",
        "L'administrateur envoie les identifiants **directement à l'utilisateur** ; celui-ci change son mot de passe dès la première connexion.",
        "Tout changement de **rôle ou de territoire** relève exclusivement de l'administrateur.",
        "En cas de départ, de changement de fonction ou d'inactivité, l'administrateur **désactive** le compte sans délai, sur notification officielle ; en cas de remplacement d'un point focal, il réinitialise le mot de passe et transfère le compte au remplaçant désigné.",
        "Chaque mois, l'administrateur lance la **requête de contrôle des territoires** (manuel de l'administrateur, 6.3) : elle doit renvoyer zéro ligne.",
        "Chaque mois, il filtre l'écran Utilisateurs sur l'étiquette rouge **« Sans connexion depuis plus de 90 jours »** et traite chaque compte signalé avec le responsable hiérarchique : maintien justifié, ou désactivation.",
    ],
    "Compte, rôle, territoire et affectations datées dans l'écran Utilisateurs, avec la **date de dernière connexion** et le signalement des comptes inactifs ; création, modification et attribution de rôle au journal d'audit.",
    "La plateforme mémorise la **dernière** connexion de chaque compte, mais ne trace pas chaque connexion au journal d'audit. Un compte qui ne s'est jamais connecté compte depuis sa date de création.")
pos('POS-06', 'Demande de partage de données',
    "Secrétariat technique (instruction), comité de pilotage (décision), cellule informatique (mise en œuvre)",
    "Une entité extérieure au MINSANTE demande des données au-delà de celles du tableau de bord public.",
    "Le comité de pilotage dispose de 30 jours calendaires pour approuver, rejeter ou demander des compléments.",
    [
        "La demande précise l'**objet**, les **éléments de données** requis, l'**utilisation prévue** et les **mesures de sécurité** en place ; le Secrétariat technique vérifie qu'elle est complète.",
        "Le comité de pilotage décide dans les 30 jours calendaires.",
        "Si la demande est approuvée, le Secrétariat technique prépare un **accord de partage de données**, signé par les deux parties **avant tout transfert**.",
        "La cellule informatique configure les droits correspondants (compte en lecture, ou export agrégé) et consigne l'échange dans le registre d'interopérabilité.",
    ],
    "Rôle en lecture et territoire configuré par l'administrateur ; accord et décision conservés hors plateforme (registre de la partie 5). Les règles de fond relèvent de la politique de gouvernance des données (livrable D5, DOSTS).")
pos('POS-07', 'Formation des nouveaux utilisateurs',
    "Secrétariat technique (profils nationaux et régionaux) ; point focal régional (districts et aires de santé)",
    "Une personne doit recevoir un compte, ou une mise à jour importante est déployée.",
    "Avant la remise des identifiants.",
    [
        "Organiser une formation standardisée couvrant les flux de travail du **profil** (guide de l'utilisateur), les normes de saisie, la confidentialité des données et le signalement au service d'assistance, avec les supports validés par le comité de pilotage.",
        "Consigner la **validation de la formation** de chaque personne dans l'écran **Journal de formation** (une ligne par personne : adresse électronique, date, organisateur, modules suivis, résultat). Le journal ne se modifie pas : une erreur se corrige par une nouvelle ligne, et la ligne la plus récente de la personne fait foi.",
        "L'administrateur ne crée le compte qu'après cette confirmation (POS-05) : la plateforme le vérifie à l'adresse électronique saisie.",
        "Après une mise à jour importante de la plateforme ou du modèle de données, organiser une **session de remise à niveau** pour tous les utilisateurs actifs.",
        "Pour une structure extérieure au MINSANTE, la formation complète est assurée par le Secrétariat technique, aux frais de la structure.",
    ],
    "Journal de formation de la plateforme (écran **Journal de formation**, en ajout seul) ; les dérogations à la formation préalable y sont inscrites avec leur justification.",
    "Les sessions de **remise à niveau** après une mise à jour importante ne sont pas des conditions d'accès : elles s'inscrivent au journal comme les autres formations, mais la plateforme ne bloque pas un compte qui n'y a pas assisté.")
pos('POS-08', "Service d'assistance et support technique",
    "Administrateur (cellule informatique) ; fournisseur de la plateforme pour les incidents transmis",
    "Un utilisateur rencontre un échec de connexion, une erreur de saisie, un comportement inattendu ou un problème de sécurité présumé.",
    "Accusé de réception sous 72 heures ouvrables ; incident critique résolu ou transmis au fournisseur sous 72 heures ; incident standard résolu sous 5 jours.",
    [
        "L'utilisateur signale l'incident par le **canal désigné** (courriel ou système de tickets) en indiquant l'écran, l'heure et le message d'erreur (capture d'écran). Le canal est affiché en haut de l'écran **Journal des incidents** ; l'exploitation le fixe avec la variable `ASSISTANCE_CANAL`.",
        "L'administrateur **enregistre** l'incident dans le journal, puis **accuse réception** dans les 72 heures et le classe : **critique** (perte de données, plateforme indisponible, faille de sécurité) ou **standard**.",
        "Il résout l'incident, ou le **transmet au fournisseur** (bouton « Transmettre », avec le nom du fournisseur) et en informe le coordinateur national (hors plateforme : le journal n'en garde pas trace) si la cellule informatique ne peut pas le résoudre.",
        "Tout incident et sa résolution restent dans le **journal des incidents** ; à la réunion de gouvernance trimestrielle, les incidents examinés sont marqués « Examiné ».",
        "Pour un **incident majeur** (indisponibilité de quatre heures ou plus, ou perte ou exposition de données personnelles — définition proposée), le fournisseur remet un rapport sous 48 heures (PT-03).",
        "Chaque mois, le fournisseur remet le **rapport de maintenance** (livrable D8) : tickets, délais, disponibilité, incidents, versions, sauvegardes.",
    ],
    "Journal des incidents de la plateforme (référence INC-AAAA-NNNN, échéances d'accusé de réception et de résolution, retards signalés) ; rapports de maintenance mensuels, dont les tickets peuvent être extraits du journal.",
    "Les délais du journal sont comptés en **heures et jours calendaires** (72 h pour l'accusé de réception ; 72 h pour un incident critique ; 5 jours pour un incident standard), comme dans le rapport de maintenance : lecture plus stricte que les « heures ouvrables » du manuel. À confirmer (partie 4). Le journal n'envoie pas d'alerte : le retard s'affiche à l'écran. Pour un incident critique, la transmission au fournisseur compte comme échéance respectée (la première date entre transmission et résolution est retenue) ; pour un incident standard, seule la résolution compte. Le délai court depuis la **date de réception du signalement**, que l'administrateur saisit : si elle est saisie plus tard que la réalité, les retards sont sous-estimés.")
pos('POS-09', "Gestion de l'intégration des API",
    "Cellule informatique (évaluation, configuration) ; comité de pilotage (autorisation)",
    "Un système d'information de santé demande une connexion active avec la plateforme.",
    "Test d'au moins 15 jours en préproduction avant la mise en production ; examen annuel.",
    [
        "Le système demandeur adresse une **demande d'intégration technique** à la cellule informatique : description du système, flux, éléments de données, protocoles de sécurité.",
        "La cellule informatique évalue la faisabilité et la conformité aux normes HL7 FHIR et OpenHIE, puis présente la demande au comité de pilotage, qui autorise.",
        "Après autorisation, la cellule informatique configure la connexion et mène une **phase de test d'au moins 15 jours** en préproduction, puis valide avant la mise en production.",
        "Chaque connexion active est consignée dans le **registre d'interopérabilité** (date d'activation, système, étendue des données) et revue chaque année.",
    ],
    "Variables de connexion (`MFL_*`) et historique des synchronisations avec le MFL (manuel de l'administrateur, 7.2) ; registre d'interopérabilité hors plateforme.")
pos('POS-10', 'Audit annuel des données',
    "Secrétariat technique (organisation), CIS (échantillon avec les points focaux régionaux), équipes cadres de district (vérification)",
    "Une fois par an.",
    "Les divergences sont corrigées dans les 30 jours par le chef d'aire concerné, sous réserve de validation du district.",
    [
        "La CIS sélectionne un **échantillon représentatif de districts** avec les points focaux régionaux.",
        "Pour ces districts, extraire du registre le statut actif, le lieu de travail, les coordonnées et le GPS (registre filtré et exporté, tableaux de complétude de l'écran analytique) et les **recouper** avec les registres physiques, les registres de supervision et la vérification directe par l'équipe cadre de district.",
        "Corriger les divergences dans la plateforme : modification directe de la fiche, ou demande de modification si la fiche est validée (3.3 du guide).",
        "Compiler les résultats dans le **rapport annuel sur la qualité des données**, présenté au comité de pilotage, qui nourrit le plan d'amélioration de l'année suivante.",
    ],
    "Fiches corrigées et demandes tracées au journal d'audit ; rapport annuel hors plateforme.")

# ---------------------------------------------------------------------------
L.h1("3. Procédures techniques d'exploitation")
L.p("Ces cinq procédures s'adressent à l'administrateur système. Chacune renvoie à la section du **manuel de l'administrateur** qui donne les commandes.")
L.tableau([
    ['Code', 'Procédure', 'Quand', 'Étapes', 'Manuel de l\'administrateur'],
    ['PT-01', "Sauvegarde quotidienne et vérification", "Chaque jour (automatique) ; vérification chaque mois", "1. Contrôler le journal de la sauvegarde du jour (code de sortie 0). 2. Chaque mois, restaurer une sauvegarde dans la base jetable (`restaurer.sh --verifier`) et noter le résultat. 3. Vérifier la copie hors serveur.", '9.2 à 9.4'],
    ['PT-02', "Mise à jour de la plateforme", "À chaque livraison", "1. Sauvegarder. 2. Récupérer la version et reconstruire. 3. Attendre l'API, charger le catalogue si besoin. 4. Contrôler (santé, connexion). 5. Noter la version déployée. En cas de problème : retour arrière selon 8.3.", '8.2, 8.3'],
    ['PT-03', "Incident majeur", "Indisponibilité de quatre heures ou plus, perte ou exposition de données", "1. Constater et noter l'heure. 2. Appliquer la fiche de dépannage. 3. Prévenir la DOSTS et le fournisseur sans délai. 4. Remettre le rapport d'incident majeur sous 48 heures.", '11.1, 11.2, 11.6'],
    ['PT-04', "Compte administrateur : création et récupération", "Installation ; compte verrouillé ; départ d'un administrateur", "1. Créer au moins deux administrateurs (`seed:admin`). 2. En cas de verrouillage, réinitialiser avec `ADMIN_REINITIALISER=oui`. 3. Consigner qui a fait quoi et pourquoi.", '4.6, 11.3'],
    ['PT-05', "Reprise après sinistre", "Perte du serveur ou de la base", "1. Préparer un serveur conforme. 2. Réinstaller la pile avec le même fichier de secrets. 3. Vérifier la sauvegarde, puis restaurer. 4. Contrôler et informer les utilisateurs de la date de la dernière sauvegarde restaurée.", '11.5, 9.5'],
], largeurs=(1.4, 3.2, 3, 6.2, 2.5), taille=8.5)

# ---------------------------------------------------------------------------
L.h1('4. Écarts et points à décider')
L.p("Le manuel de gouvernance prévoit des fonctions que la plateforme ne fournit pas encore. En attendant, voici le contournement proposé, et la décision à prendre.")
L.tableau([
    ['Règle du manuel de gouvernance', 'Situation de la plateforme', 'En attendant', 'Décision / suite'],
    ["POS-01 : relance des fiches non traitées dans les 10 jours ouvrables", "Alerte à l'écran sur le tableau de bord et filtre du registre ; aucun courriel de relance", "Chaque responsable consulte l'alerte du tableau de bord au moins une fois par semaine et relance l'étape concernée", "Retenir l'alerte à l'écran, ou demander des courriels de relance (nécessite un service de messagerie)"],
    ["POS-05 : signalement des comptes sans connexion depuis plus de 90 jours", "Fourni : dernière connexion et étiquette dans l'écran Utilisateurs ; chaque connexion n'est pas tracée au journal d'audit", "Examen mensuel des comptes signalés par l'administrateur avec les responsables hiérarchiques", "Décider si chaque connexion doit être tracée au journal d'audit"],
    ["POS-07 : journal de formation dans la plateforme, qui conditionne la création du compte", "Fourni : écran Journal de formation ; la création d'un compte est refusée sans formation validée, sauf dérogation motivée inscrite au journal", "Le Secrétariat technique et les points focaux régionaux enregistrent chaque formation", "Confirmer que la dérogation motivée est admise par la gouvernance, ou la supprimer ; décider si le gestionnaire national peut à la fois enregistrer une formation et créer le compte"],
    ["POS-08 : journal des incidents ; accusé de réception sous 72 heures ouvrables", "Fourni : écran Journal des incidents (classement, transmission, résolution, examen trimestriel, retards). Le canal de signalement s'affiche s'il est renseigné (variable `ASSISTANCE_CANAL`)", "Aucun courriel automatique : le signalement arrive par le canal désigné, l'administrateur l'enregistre", "Désigner le canal (adresse électronique ou outil de tickets) et son responsable, puis renseigner `ASSISTANCE_CANAL`"],
    ["Délais en jours « ouvrables »", "Le rapport de maintenance compte en heures et jours calendaires", "Lecture plus sévère que le manuel", "Confirmer la convention (calendaires ou ouvrables, jours fériés)"],
    ["POS-06 : accord de partage de données", "Aucun outil : l'accord est un document", "Registre de la partie 5", "Modèle d'accord fourni par la politique de gouvernance (livrable D5)"],
], largeurs=(4.2, 3.8, 4.4, 3.9), taille=8.5)

# ---------------------------------------------------------------------------
L.h1('5. Registres à tenir hors plateforme')
L.p("Deux registres du manuel, le **journal de formation** (POS-07) et le **journal des incidents** (POS-08), sont tenus dans la plateforme (menu « Journal de formation » et « Journal des incidents »). Deux autres procédures s'appuient sur des registres que la plateforme ne tient pas. Colonnes proposées pour chacun (un classeur partagé suffit).")
L.tableau([
    ['Registre', 'Colonnes'],
    ["Registre d'interopérabilité (POS-09)", "Système connecté, date d'activation, flux et éléments de données, autorisation du comité (date), phase de test (dates, résultat), date du dernier examen annuel."],
    ["Demandes de partage de données (POS-06)", "Entité, date de la demande, objet, éléments demandés, décision du comité (date, décision), accord signé (date), droits configurés (date, rôle, territoire)."],
], largeurs=(4.6, 11.7), taille=9)

L.enregistrer(SORTIE)
print('Écrit :', SORTIE)
