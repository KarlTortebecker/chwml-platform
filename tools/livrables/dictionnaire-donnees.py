"""Génère le dictionnaire de données (livrable D7) : tables, colonnes, types, clés et index de la base de la plateforme.

Usage :
    cd backend && npm run dictionnaire -- ../docs/livrables/dictionnaire-donnees.json      (modèle exporté depuis les entités)
    python tools/livrables/dictionnaire-donnees.py [donnees.json] [sortie.docx]
Défauts : docs/livrables/dictionnaire-donnees.json, docs/livrables/D7-dictionnaire-donnees.docx

Le modèle vient des entités TypeORM (la source du schéma : la migration de référence et la CI garantissent que la base
y correspond). Les descriptions viennent des commentaires du code des entités, complétés ici pour les colonnes qui n'en
ont pas ; le générateur échoue si une colonne reste sans description.
"""
import json
import os
import sys
from collections import OrderedDict

sys.path.insert(0, os.path.dirname(__file__))
from _docx import Livrable  # noqa: E402

RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
DONNEES = sys.argv[1] if len(sys.argv) > 1 else os.path.join(RACINE, 'docs', 'livrables', 'dictionnaire-donnees.json')
SORTIE = sys.argv[2] if len(sys.argv) > 2 else os.path.join(RACINE, 'docs', 'livrables', 'D7-dictionnaire-donnees.docx')

DOMAINES = OrderedDict([
    ('ascp', ("Registre des agents (ASC)", "La fiche de l'agent et tout ce qui s'y rattache : contrats, supervisions, formations, doublons, imports.")),
    ('users', ('Comptes', "Les comptes des utilisateurs.")),
    ('acces', ('Accès et rôles', "Rôles, permissions, affectations (avec territoire) et menu.")),
    ('geographie', ('Référentiel géographique', "Régions, départements, districts, aires de santé, et formations sanitaires.")),
    ('gouvernance', ('Gouvernance', "Demandes de modification, régime des attributs, accords de partage, journal de formation et journal des incidents.")),
    ('formulaire', ('Outil de collecte', "Champs ajoutés à la fiche, réglage des champs de base et versions du formulaire.")),
    ('referentiels', ('Référentiels de saisie', "Catalogues utilisés par la fiche : modules de formation, ressources.")),
    ('audit', ("Journal d'audit", "Qui a fait quoi, et quand.")),
    ('mfl', ('Interopérabilité MFL', "Synchronisations avec la liste des formations sanitaires (Master Facility List).")),
])

# Rôle de chaque table, rédigé pour le lecteur : les commentaires du code d'une entité parlent aux développeurs.
TABLES = {
    'users': "Comptes des utilisateurs de la plateforme (identité, mot de passe haché, état, dernière connexion).",
    'roles': "Rôles de la plateforme (gestionnaire national, point focal régional, chef d'aire de santé…) et niveau géographique de chacun.",
    'permissions': "Droits fins vérifiés par l'API (lire une fiche, valider, importer, gérer les comptes…).",
    'role_permissions': "Matrice des droits : quelles permissions chaque rôle reçoit.",
    'user_role_assignments': "Rôles attribués à chaque compte, avec leur territoire et leur période de validité ; une révocation date la fin de l'affectation.",
    'menus': "Entrées du menu de l'application et permission nécessaire pour les voir.",
    'ascp': "Fiche de l'agent de santé communautaire : identité, adresse, parcours professionnel, statut, étape de validation. Table centrale du registre.",
    'ascp_activites': "Activités menées par l'agent (curatives, préventives, promotionnelles, de réhabilitation, de rapportage…).",
    'ascp_affectations': "Historique des formations sanitaires de rattachement de l'agent, avec leur période.",
    'ascp_audit_log': "Historique des opérations sur une fiche : qui, quand, valeurs avant et après.",
    'ascp_besoins_renforcement': "Modules de formation que l'agent souhaite suivre pour renforcer ses capacités.",
    'ascp_categories': "Catégories auxquelles l'agent appartient (avec l'année d'entrée et de sortie).",
    'ascp_contrats': "Motivation financière et contractualisation de l'agent.",
    'ascp_difficultes_rencontrees': "Difficultés rencontrées par l'agent dans l'exercice de ses fonctions.",
    'ascp_dotations_ressource': "Équipements et intrants remis à l'agent.",
    'ascp_doublons_candidats': "Paires de fiches qui se ressemblent, détectées par la plateforme, et la décision prise (fusion ou écartement).",
    'ascp_parcours_formation': "Parcours de formation de l'agent (année d'enrôlement), une ligne par agent.",
    'ascp_supervisions': "Supervision de l'agent : fréquence, dernière visite, entité et profil du superviseur.",
    'ascp_validations_module': "Modules de formation suivis par l'agent, avec l'année et l'état d'achèvement.",
    'ascp_zones_intervention': "Localités couvertes par l'agent, avec leur période.",
    'imports_ascp': "Lots d'import en masse de fiches : fichier, mode, avancement, comptes rendus et rapport.",
    'audit_log': "Journal d'audit général : opérations sur les comptes, les rôles, les référentiels, les fiches et les demandes.",
    'champs_base_config': "Réglage des champs de base de la fiche (libellé, aide, masquage, liste de valeurs).",
    'champs_formulaire': "Champs ajoutés à la fiche par l'administrateur, sans intervention d'un développeur.",
    'formulaire_versions': "Versions successives du formulaire de la fiche, toutes conservées.",
    'localites': "Référentiel géographique hiérarchique : région, département, district, arrondissement, aire de santé, quartier.",
    'structures_sanitaires': "Formations sanitaires, avec leur code dans la liste nationale (MFL) et leur localisation.",
    'accords_partage': "Accords de partage de données signés avec des partenaires extérieurs au MINSANTE.",
    'demandes_modification': "Demandes de modification d'un attribut d'une fiche validée (ou d'un référentiel), et leur examen.",
    'parametres_gouvernance': "Régime de modification de chaque attribut : direct, avec approbation ou interdit.",
    'formations_utilisateurs': "Journal de formation des nouveaux utilisateurs (POS-07), en ajout seul : condition préalable à la création d'un compte.",
    'incidents': "Journal des incidents du service d'assistance (POS-08) : signalement, classement, transmission, résolution et examen.",
    'synchros_mfl': "Exécutions de la synchronisation avec la liste nationale des formations sanitaires (MFL).",
    'modules_formation': "Catalogue des modules de formation proposés aux agents.",
    'ressources': "Catalogue des équipements et intrants pouvant être remis aux agents.",
}

TYPES = {
    'character varying': 'texte', 'text': 'texte long', 'uuid': 'identifiant (UUID)', 'integer': 'entier',
    'smallint': 'entier', 'bigint': 'entier long', 'boolean': 'oui / non', 'date': 'date',
    'timestamp without time zone': 'date et heure', 'timestamp with time zone': 'date et heure (fuseau)',
    'numeric': 'nombre décimal', 'double precision': 'nombre décimal', 'real': 'nombre décimal', 'jsonb': 'JSON',
    'json': 'JSON', 'simple-array': 'liste', 'geometry': 'géométrie PostGIS', 'point': 'point',
}

# Descriptions communes à toutes les tables.
GENERIQUE = {
    'id': "Identifiant technique de la ligne (UUID généré par la base).",
    'createdAt': "Date et heure de création de la ligne.",
    'updatedAt': "Date et heure de la dernière modification de la ligne.",
}

# Descriptions propres à une colonne : clé « table.colonne » (ou « *.colonne » pour toutes les tables).
SPECIFIQUE = {
    '*.ordre': "Rang d'affichage (ordre croissant).",
    '*.actif': "Vrai si la ligne est utilisable ; faux si elle est désactivée (elle n'est jamais supprimée).",
    '*.libelle': "Libellé affiché à l'écran, en français.",
    '*.libelleEn': "Libellé affiché à l'écran, en anglais.",
    '*.type': "Type ou nature de la ligne (valeurs : voir l'annexe A).",
    '*.statut': "État de la ligne (valeurs : voir l'annexe A).",
    '*.dateDebut': "Début de la période de validité.",
    '*.dateFin': "Fin de la période de validité (vide : encore en cours).",
    '*.validiteDebut': "Début de la période de validité.",
    '*.validiteFin': "Fin de la période de validité (vide : encore valide).",
    '*.creeParId': "Utilisateur qui a créé la ligne.",
    '*.modifieParId': "Dernier utilisateur qui a modifié la ligne.",
    '*.utilisateurId': "Utilisateur qui a effectué l'opération.",
    'roles.code': "Code du rôle (par exemple ADMIN_NATIONAL), utilisé par l'API et par la matrice des permissions.",
    'roles.masquageChampsSensibles': "Indicateur prévu pour masquer les champs sensibles aux rôles à privilège réduit ; non appliqué à cette version.",
    'user_role_assignments.dateFin': "Fin de l'affectation, exclue : le rôle est actif tant que la date est vide ou postérieure à aujourd'hui. Une révocation pose la date du jour, ce qui coupe l'accès immédiatement.",
    'ascp.fusionneVersId': "Quand la fiche a été absorbée par une fusion de doublons : la fiche conservée. La fiche reste en base mais sort du registre courant.",
    'ascp.versionFormulaire': "Version du formulaire en vigueur au dernier enregistrement des champs personnalisés.",
    'ascp.adresse_departement': "Département de résidence (libellé recopié du référentiel pour filtrer et exporter sans jointure).",
    'ascp_audit_log.entiteSource': "Élément de la fiche réellement modifié (la fiche elle-même, un contrat, une activité…).",
    'ascp_doublons_candidats.conserveId': "Fiche conservée à l'issue d'une fusion ; l'autre reste en base, marquée comme fusionnée.",
    'localites.codeSource': "Code de la localité dans le fichier ou la liste d'où elle provient ; vide pour une localité saisie à la main. Unique quand il est renseigné.",
    'ascp.besoinRenforcement': "L'agent déclare un besoin de renforcement de capacités (oui / non) ; vide : pas de réponse. Les modules souhaités sont dans `ascp_besoins_renforcement`.",
    'ascp.clientRef': "Identifiant de création généré par l'appareil lors d'une saisie hors ligne : si l'envoi est rejoué à la reconnexion, la fiche déjà créée est retrouvée au lieu d'être dupliquée.",
    'champs_base_config.obligatoire': "Oui ou non pour rendre le champ obligatoire ; vide : comportement d'origine du formulaire.",
    'synchros_mfl.depuis': "Date de départ de la mise à jour demandée à la MFL (mode incrémental).",
    'synchros_mfl.rapport': "Compte rendu de la synchronisation ; vide en cas d'échec avant la lecture de la MFL.",
    'menus.code': "Code du menu, repris par les écrans pour le traduire.",
    'menus.icone': "Nom de l'icône affichée à côté du libellé.",
    'menus.route': "Adresse de l'écran dans l'application ; vide pour une entrée sans écran.",
    'menus.parentId': "Entrée de menu parente, pour une entrée imbriquée.",
    'menus.permissionRequiseId': "Permission nécessaire pour voir l'entrée ; vide : visible de tout utilisateur connecté.",
    'permissions.code': "Code de la permission (par exemple ASCP_READ), tel qu'il est vérifié par l'API.",
    'permissions.ressource': "Ressource concernée (fiche, utilisateur, demande…).",
    'permissions.action': "Nature de l'action : lire, créer, modifier, supprimer ou administrer.",
    'permissions.description': "Ce que la permission autorise.",
    'role_permissions.roleId': "Rôle qui reçoit la permission.",
    'role_permissions.permissionId': "Permission accordée au rôle.",
    'roles.libelle': "Nom du rôle affiché à l'écran.",
    'roles.typePerimetre': "Niveau géographique auquel le rôle s'exerce : national, région, district, aire de santé ou formation sanitaire.",
    'roles.description': "Rôle du profil dans la chaîne de validation.",
    'user_role_assignments.userId': "Compte qui reçoit le rôle.",
    'user_role_assignments.roleId': "Rôle attribué.",
    'user_role_assignments.perimetreLocaliteId': "Territoire du rôle (région, district ou aire de santé) ; vide : périmètre national.",
    'user_role_assignments.accordPartageId': "Accord de partage de données qui justifie l'accès d'un partenaire extérieur, s'il y en a un.",
    'users.email': "Adresse électronique du compte : identifiant de connexion.",
    'users.passwordHash': "Mot de passe haché (bcrypt) ; le mot de passe lui-même n'est jamais conservé.",
    'users.nom': "Nom de famille de l'utilisateur.",
    'users.prenom': "Prénom de l'utilisateur.",
    'users.actif': "Vrai si le compte peut se connecter ; faux s'il est désactivé.",
    'users.mustChangePassword': "Vrai tant que l'utilisateur n'a pas remplacé le mot de passe provisoire.",
    'users.derniereConnexion': "Dernière connexion réussie ; sert à signaler les comptes inactifs depuis plus de 90 jours.",
    'ascp.codeAscp': "Code unique de l'agent, généré par la plateforme à partir d'une séquence.",
    'ascp.numeroMinfi': "Numéro MINFI de l'agent, quand il existe.",
    'ascp.numeroCNI': "Numéro de la carte nationale d'identité.",
    'ascp.dateDelivranceCNI': "Date de délivrance de la carte nationale d'identité.",
    'ascp.nomComplet': "Nom de l'agent (nom de famille ; le prénom est dans `prenom`). Colonne utilisée pour la recherche et la détection des doublons.",
    'ascp.prenom': "Prénom de l'agent.",
    'ascp.petitNomLocal': "Nom usuel ou surnom local de l'agent.",
    'ascp.dateNaissance': "Date de naissance.",
    'ascp.sexe': "Sexe de l'agent (valeurs : voir l'annexe A).",
    'ascp.telephone': "Numéro de téléphone principal.",
    'ascp.telephoneSecondaire': "Numéro de téléphone secondaire.",
    'ascp.email': "Adresse électronique de l'agent.",
    'ascp.villeNaissance': "Ville de naissance.",
    'ascp.regionNaissance': "Région de naissance.",
    'ascp.nomMere': "Nom de la mère.",
    'ascp.regionOrigineDuPere': "Région d'origine du père.",
    'ascp.statutMatrimonial': "Situation matrimoniale (valeurs : voir l'annexe A).",
    'ascp.nombreEnfants': "Nombre d'enfants à charge.",
    'ascp.conditionPhysique': "Condition physique éventuelle (handicap), pour l'accompagnement.",
    'ascp.photoUrl': "Chemin de la photo de l'agent.",
    'ascp.statutFonctionnel': "Situation de l'agent dans le dispositif : actif, inactif ou décédé.",
    'ascp.dateEffetStatut': "Date à partir de laquelle le statut fonctionnel s'applique.",
    'ascp.structureRattachementActuelleId': "Formation sanitaire à laquelle l'agent est rattaché aujourd'hui.",
    'ascp.valide': "Vrai quand la fiche est au statut VALIDEE (définitive).",
    'ascp.statutValidation': "Étape de la chaîne de validation : BROUILLON, SOUMISE, ENREGISTREE, CONFIRMEE, VALIDEE ou A_CORRIGER.",
    'ascp.valideParId': "Utilisateur qui a validé définitivement la fiche.",
    'ascp.statutDepuis': "Date d'entrée de la fiche dans son statut de validation actuel ; sert à repérer les fiches en attente depuis plus de 10 jours ouvrables.",
    'ascp.adresse_quartier_id': "Quartier de résidence (référence au référentiel géographique).",
    'ascp.adresse_region': "Région de résidence (libellé recopié du référentiel pour filtrer sans jointure).",
    'ascp.adresse_district': "District de santé de résidence (libellé recopié).",
    'ascp.adresse_arrondissement': "Arrondissement de résidence (libellé recopié).",
    'ascp.adresse_commune': "Commune de résidence.",
    'ascp.adresse_aire_sante': "Aire de santé de résidence (libellé recopié).",
    'ascp.adresse_quartier_domicile': "Quartier ou lieu-dit du domicile, en texte libre.",
    'ascp.adresse_geolocalisation': "Coordonnées GPS du domicile.",
    'ascp.bgpro_niveau_scolaire': "Niveau scolaire atteint.",
    'ascp.bgpro_profession_principale': "Profession principale de l'agent.",
    'ascp.bgpro_lieu_travail_principal': "Lieu de travail principal.",
    'ascp.bgpro_geolocalisation_travail': "Coordonnées GPS du lieu de travail.",
    'ascp.bgpro_competences_informatiques': "Compétences informatiques déclarées.",
    'ascp.bgpro_competences_linguistiques': "Langues officielles parlées.",
    'ascp.bgpro_langue_locale_principale': "Langue locale principale.",
    'ascp.bgpro_autres_langues_locales': "Autres langues locales parlées.",
    'ascp_activites.ascpId': "Agent qui exerce l'activité.",
    'ascp_activites.libelle': "Intitulé de l'activité.",
    'ascp_activites.periode': "Période pendant laquelle l'activité est menée.",
    'ascp_affectations.ascpId': "Agent concerné.",
    'ascp_affectations.structureSanitaireId': "Formation sanitaire de rattachement pendant la période.",
    'ascp_audit_log.ascpId': "Fiche concernée.",
    'ascp_audit_log.action': "Opération effectuée sur la fiche.",
    'ascp_audit_log.horodatage': "Date et heure de l'opération.",
    'ascp_audit_log.anciennesValeurs': "Valeurs avant l'opération.",
    'ascp_audit_log.nouvellesValeurs': "Valeurs après l'opération.",
    'ascp_besoins_renforcement.ascpId': "Agent qui exprime le besoin.",
    'ascp_besoins_renforcement.moduleFormationId': "Module de formation souhaité.",
    'ascp_categories.ascpId': "Agent concerné.",
    'ascp_categories.anneeDebut': "Année d'entrée dans la catégorie.",
    'ascp_categories.anneeFin': "Année de sortie de la catégorie (vide : toujours dans la catégorie).",
    'ascp_contrats.ascpId': "Agent concerné.",
    'ascp_contrats.motivationFinanciere': "Type de motivation financière perçue.",
    'ascp_contrats.montantMensuel': "Montant mensuel perçu.",
    'ascp_contrats.contractualise': "Vrai si l'agent est sous contrat.",
    'ascp_contrats.organisationContractuelle': "Organisation avec laquelle le contrat est passé.",
    'ascp_contrats.debutPriseEnCharge': "Début de la prise en charge financière.",
    'ascp_contrats.finContrat': "Fin du contrat.",
    'ascp_contrats.typeContrat': "Nature du contrat.",
    'ascp_difficultes_rencontrees.ascpId': "Agent concerné.",
    'ascp_difficultes_rencontrees.descriptif': "Précision apportée par l'agent sur la difficulté.",
    'ascp_dotations_ressource.ascpId': "Agent doté.",
    'ascp_dotations_ressource.ressourceId': "Équipement ou intrant attribué.",
    'ascp_dotations_ressource.dateAttribution': "Date de l'attribution.",
    'ascp_dotations_ressource.quantite': "Quantité attribuée.",
    'ascp_doublons_candidats.ascpAId': "Première fiche de la paire.",
    'ascp_doublons_candidats.ascpBId': "Seconde fiche de la paire.",
    'ascp_doublons_candidats.scoreSimilarite': "Score de ressemblance calculé entre les deux fiches.",
    'ascp_doublons_candidats.criteresCompares': "Critères qui ont concordé entre les deux fiches.",
    'ascp_doublons_candidats.traiteParId': "Utilisateur qui a fusionné ou écarté la paire.",
    'ascp_doublons_candidats.dateTraitement': "Date de la fusion ou de l'écartement.",
    'ascp_doublons_candidats.dateDetection': "Date à laquelle la paire a été détectée.",
    'ascp_parcours_formation.ascpId': "Agent concerné (une ligne par agent).",
    'ascp_parcours_formation.anneeEnrolement': "Année d'enrôlement de l'agent.",
    'ascp_supervisions.ascpId': "Agent supervisé.",
    'ascp_supervisions.frequence': "Fréquence de la supervision.",
    'ascp_supervisions.dateDerniereSupervision': "Date de la dernière supervision.",
    'ascp_supervisions.entiteSuperviseuse': "Entité qui supervise l'agent.",
    'ascp_supervisions.profilSuperviseur': "Profil du superviseur.",
    'ascp_validations_module.parcoursFormationId': "Parcours de formation concerné.",
    'ascp_validations_module.moduleFormationId': "Module suivi.",
    'ascp_validations_module.anneeValidation': "Année de validation du module.",
    'ascp_validations_module.statutCompletion': "État d'achèvement du module (valeurs : voir l'annexe A).",
    'ascp_zones_intervention.ascpId': "Agent concerné.",
    'ascp_zones_intervention.localiteId': "Localité couverte par l'agent.",
    'imports_ascp.nomFichier': "Nom du fichier importé.",
    'imports_ascp.mode': "Mode de l'import (valeurs : voir l'annexe A).",
    'imports_ascp.total': "Nombre de lignes lues dans le fichier.",
    'imports_ascp.traitees': "Nombre de lignes déjà traitées (avancement).",
    'imports_ascp.creees': "Nombre de fiches créées.",
    'imports_ascp.misesAJour': "Nombre de fiches mises à jour.",
    'imports_ascp.inchangees': "Nombre de lignes dont la fiche était déjà identique.",
    'imports_ascp.ignorees': "Nombre de lignes ignorées.",
    'imports_ascp.rejetees': "Nombre de lignes rejetées pour erreur.",
    'imports_ascp.avertissements': "Nombre d'avertissements relevés.",
    'imports_ascp.rapport': "Rapport détaillé de l'import (erreurs et avertissements par ligne).",
    'imports_ascp.colonnesReconnues': "Colonnes du fichier reconnues et utilisées.",
    'imports_ascp.colonnesIgnorees': "Colonnes du fichier non reconnues, donc ignorées.",
    'imports_ascp.termineLe': "Date et heure de fin de l'import.",
    'audit_log.entite': "Type d'objet concerné (fiche, compte, rôle…).",
    'audit_log.entiteId': "Identifiant de l'objet concerné.",
    'audit_log.operation': "Opération effectuée (création, modification, suppression, validation…).",
    'audit_log.horodatage': "Date et heure de l'opération.",
    'audit_log.avant': "État de l'objet avant l'opération.",
    'audit_log.apres': "État de l'objet après l'opération.",
    'champs_base_config.libelle': "Libellé personnalisé du champ, en français (vide : libellé d'origine).",
    'champs_base_config.libelleEn': "Libellé personnalisé du champ, en anglais.",
    'champs_base_config.aide': "Texte d'aide affiché sous le champ.",
    'champs_base_config.masque': "Vrai si le champ est masqué dans le formulaire.",
    'champs_formulaire.section': "Section du formulaire où le champ s'affiche.",
    'champs_formulaire.obligatoire': "Vrai si la saisie du champ est obligatoire.",
    'champs_formulaire.options': "Liste des valeurs proposées, pour un champ à choix.",
    'formulaire_versions.numero': "Numéro de version, croissant.",
    'formulaire_versions.auteurId': "Utilisateur qui a enregistré la version.",
    'localites.nom': "Nom de la localité.",
    'localites.parentId': "Localité de niveau supérieur (par exemple la région d'un département).",
    'localites.cheminHierarchique': "Chemin complet depuis la racine, pour retrouver toutes les localités d'un territoire.",
    'localites.geometrie': "Contour géographique de la localité (PostGIS).",
    'localites.classification': "Classification de la localité (urbaine, rurale…).",
    'structures_sanitaires.codeMfl': "Code de la formation sanitaire dans la liste nationale (MFL).",
    'structures_sanitaires.derniereSynchroMfl': "Date de la dernière mise à jour depuis la MFL.",
    'structures_sanitaires.nom': "Nom de la formation sanitaire.",
    'structures_sanitaires.niveau': "Niveau de la pyramide sanitaire.",
    'structures_sanitaires.categorie': "Catégorie de la formation sanitaire.",
    'structures_sanitaires.localiteId': "Localité où se trouve la formation sanitaire.",
    'structures_sanitaires.geolocalisation': "Coordonnées GPS de la formation sanitaire.",
    'accords_partage.partenaire': "Nom du partenaire qui reçoit les données.",
    'accords_partage.perimetreAcces': "Périmètre des données couvertes par l'accord.",
    'accords_partage.dateSignature': "Date de signature de l'accord.",
    'accords_partage.champsExclus': "Champs exclus du partage.",
    'demandes_modification.entiteType': "Type d'objet à modifier (fiche, localité, formation sanitaire).",
    'demandes_modification.entiteId': "Identifiant de l'objet à modifier.",
    'demandes_modification.attribut': "Champ concerné par la modification.",
    'demandes_modification.ancienneValeur': "Valeur avant modification.",
    'demandes_modification.nouvelleValeur': "Valeur demandée.",
    'demandes_modification.motif': "Raison de la demande, ou motif du refus.",
    'demandes_modification.dateValiditeTemporelle': "Date d'effet de la modification.",
    'demandes_modification.soumisParId': "Utilisateur qui a fait la demande.",
    'demandes_modification.examineParId': "Utilisateur qui l'a acceptée ou refusée.",
    'formations_utilisateurs.nomComplet': "Nom complet de la personne formée.",
    'formations_utilisateurs.organisateur': "Qui a organisé la formation : SECRETARIAT_TECHNIQUE ou POINT_FOCAL_REGIONAL.",
    'formations_utilisateurs.dateSession': "Date de la session de formation.",
    'formations_utilisateurs.resultat': "VALIDEE, NON_VALIDEE, ou DEROGATION (compte créé sans formation, sur décision motivée).",
    'formations_utilisateurs.enregistreParId': "Utilisateur qui a inscrit la ligne au journal.",
    'incidents.titre': "Titre court de l'incident.",
    'incidents.description': "Description de l'incident.",
    'incidents.categorie': "CONNEXION, SAISIE, COMPORTEMENT, SECURITE ou AUTRE.",
    'incidents.statut': "SIGNALE, ACCUSE, TRANSMIS ou RESOLU.",
    'incidents.signaleLe': "Date et heure de réception du signalement : point de départ des délais.",
    'incidents.accuseLe': "Date et heure de l'accusé de réception.",
    'incidents.transmisLe': "Date et heure de la transmission au fournisseur.",
    'incidents.resoluLe': "Date et heure de la résolution.",
    'incidents.resolution': "Description de la résolution.",
    'incidents.enregistreParId': "Utilisateur qui a inscrit l'incident au journal.",
    'parametres_gouvernance.entiteType': "Type d'objet auquel l'attribut appartient.",
    'parametres_gouvernance.mode': "Régime : DIRECT, APPROBATION ou INTERDIT.",
    'synchros_mfl.mode': "Mode de la synchronisation (valeurs : voir l'annexe A).",
    'synchros_mfl.debutLe': "Date et heure de début.",
    'synchros_mfl.finLe': "Date et heure de fin.",
    'synchros_mfl.declencheePar': "Utilisateur qui a lancé la synchronisation, ou le système.",
    'modules_formation.categorie': "Regroupement du module dans le catalogue.",
    'ressources.nom': "Nom de l'équipement ou de l'intrant.",
    'ressources.categorie': "Équipement ou intrant/médicament.",
}


def description(table, col, fks):
    d = SPECIFIQUE.get(f"{table['table']}.{col['nom']}") or col['description']
    if not d:
        d = SPECIFIQUE.get(f"*.{col['nom']}") or GENERIQUE.get(col['nom'], '')
    if not d:
        for fk in fks:
            if col['nom'] in fk['colonnes']:
                d = f"Référence vers « {fk['table_referencee']} »."
    return d


def type_lisible(col):
    t = TYPES.get(col['type'], col['type'])
    if col['longueur'] and col['type'] == 'character varying':
        t += f" ({col['longueur']})"
    return t


def main():
    with open(DONNEES, encoding='utf-8') as f:
        modele = json.load(f)
    tables = modele['tables']
    manquantes = []
    for t in tables:
        for c in t['colonnes']:
            c['_desc'] = description(t, c, t['cles_etrangeres'])
            if not c['_desc']:
                manquantes.append(f"{t['table']}.{c['nom']}")
    if manquantes:
        sys.exit('Colonnes sans description (à ajouter dans SPECIFIQUE) : ' + ', '.join(manquantes))
    sans_table = [t['table'] for t in tables if t['table'] not in TABLES]
    if sans_table:
        sys.exit('Tables sans description (à ajouter dans TABLES) : ' + ', '.join(sans_table))
    inconnus = sorted({t['domaine'] for t in tables} - set(DOMAINES))
    if inconnus:
        sys.exit('Domaines sans libellé : ' + ', '.join(inconnus))

    nb_col = sum(len(t['colonnes']) for t in tables)
    L = Livrable(
        'Dictionnaire de données',
        "Tables, colonnes, types, clés et index de la base de la plateforme LMASC",
        'LMASC-D7-DD', f"Version 0.1 (provisoire) — généré le {modele['genere_le']}",
        'Projet — à valider avec la cellule informatique ; version anglaise à suivre',
    )
    L.sommaire()
    L.h1('1. Objet et mode d\'emploi')
    L.p(f"Ce document décrit les **{len(tables)} tables** et les **{nb_col} colonnes** de la base PostgreSQL de la plateforme. Il s'adresse à la cellule informatique du MINSANTE, à l'équipe d'analyse et à toute personne qui doit comprendre ou interroger les données (extraction, passerelle vers un autre système, reprise de la plateforme par un autre prestataire).")
    L.p("Il est **généré** à partir du modèle de la plateforme : le schéma de la base est défini par les entités du code, et la chaîne de migrations est contrôlée à chaque livraison pour qu'elle y corresponde. Une nouvelle version est donc produite à chaque évolution du schéma (commande en tête du fichier `tools/livrables/dictionnaire-donnees.py`).")
    L.encadre('Statut.', "Version provisoire. Les descriptions de colonnes viennent des commentaires du code et de compléments rédigés par l'équipe de développement : elles n'ont pas encore été relues par la DOSTS. Les valeurs codées sont données en annexe A ; le schéma se lit mieux avec le manuel de l'administrateur (partie 6 pour les comptes et les territoires).")
    L.h2('Conventions')
    L.puces([
        "Les noms de tables sont au pluriel et en minuscules ; les noms de colonnes gardent la casse du code (par exemple `statutValidation`). Les colonnes d'une adresse ou d'un parcours professionnel de l'agent sont préfixées `adresse_` et `bgpro_`.",
        "Chaque table a une **clé primaire** `id` de type UUID, sauf indication contraire. Une **clé étrangère** relie une colonne à la clé d'une autre table ; l'option de suppression dit ce qui se passe si la ligne référencée disparaît : `RESTRICT` (suppression refusée tant qu'elle est utilisée) ou `CASCADE` (les lignes dépendantes disparaissent avec elle).",
        "« Obligatoire » : la colonne ne peut pas être vide. Une colonne de type « date et heure » est enregistrée sans fuseau (heure du serveur, en général UTC).",
        "Les **statuts** et les **types** sont enregistrés sous forme de codes en majuscules (par exemple `VALIDEE`) ; l'annexe A les liste.",
        "Les lignes ne sont en principe jamais supprimées : un compte, un champ ou une localité se **désactive**. Le journal de formation et le journal d'audit sont en **ajout seul**.",
        "La plateforme crée aussi, hors entités, les extensions PostgreSQL `postgis`, `pg_trgm`, `pgcrypto` et `uuid-ossp`, la séquence `ascp_code_seq` (codes des agents) et sept index de recherche de la table `ascp` (migration de référence). La table `migrations` (suivi des migrations) et la table `spatial_ref_sys` (PostGIS) complètent les tables ci-dessous dans la base.",
    ])

    L.h1("2. Vue d'ensemble")
    lignes = [['Domaine', 'Table', 'Rôle', 'Colonnes']]
    for code, (libelle, _) in DOMAINES.items():
        for t in [x for x in tables if x['domaine'] == code]:
            lignes.append([libelle, f"`{t['table']}`", TABLES[t['table']], str(len(t['colonnes']))])
    L.tableau(lignes, largeurs=(3.0, 4.6, 6.6, 2.0), taille=8.5)

    L.h1('3. Détail par table')
    for code, (libelle, intro) in DOMAINES.items():
        du_domaine = [x for x in tables if x['domaine'] == code]
        if not du_domaine:
            continue
        L.h2(libelle)
        L.p(intro, italique=True)
        for t in du_domaine:
            L.h3(t['table'])
            L.p(TABLES[t['table']])
            lignes = [['Colonne', 'Type', 'Oblig.', 'Description']]
            for c in t['colonnes']:
                marques = []
                if c['cle_primaire']:
                    marques.append('clé primaire')
                if c['unique'] and not c['cle_primaire']:
                    marques.append('unique')
                if c['genere'] == 'increment':
                    marques.append('numéro automatique')
                desc = c['_desc']
                if c['valeurs']:
                    desc += ' Valeurs : ' + ', '.join(c['valeurs']) + '.'
                if c['defaut'] not in (None, '') and not c['cle_primaire']:
                    brut = str(c['defaut']).strip(chr(39))
                    desc += f" Par défaut : {'liste vide' if brut in ('[]', '{}') else brut}."
                if marques:
                    desc += ' (' + ', '.join(marques) + ')'
                lignes.append([f"`{c['nom']}`", type_lisible(c), 'oui' if c['obligatoire'] else 'non', desc])
            L.tableau(lignes, largeurs=(5.3, 2.4, 1.1, 7.5), taille=8)
            if t['cles_etrangeres']:
                L.p('**Clés étrangères** : ' + ' ; '.join(
                    f"`{', '.join(f['colonnes'])}` → `{f['table_referencee']}` (suppression : {f['suppression']})" for f in t['cles_etrangeres']) + '.')
            idx = [i for i in t['index'] if i['colonnes']]
            if idx:
                L.p('**Index** : ' + ' ; '.join(
                    f"{'unique ' if i['unique'] else ''}({', '.join(i['colonnes'])})" for i in idx) + '.')

    L.h1('Annexe A. Valeurs codées')
    L.p("Valeurs que prennent les colonnes de statut ou de type. Celles marquées « énumération » sont contraintes par la base ; les autres sont des codes appliqués par l'API.")
    enumerations = []
    for t in tables:
        for c in t['colonnes']:
            if c['valeurs']:
                enumerations.append([f"`{t['table']}.{c['nom']}`", 'énumération', ', '.join(c['valeurs'])])
    codes = [
        ['`ascp.statutValidation`', 'code', 'BROUILLON, SOUMISE, ENREGISTREE, CONFIRMEE, VALIDEE, A_CORRIGER'],
        ['`formations_utilisateurs.resultat`', 'code', 'VALIDEE, NON_VALIDEE, DEROGATION'],
        ['`formations_utilisateurs.organisateur`', 'code', 'SECRETARIAT_TECHNIQUE, POINT_FOCAL_REGIONAL'],
        ['`incidents.categorie`', 'code', 'CONNEXION, SAISIE, COMPORTEMENT, SECURITE, AUTRE'],
        ['`incidents.gravite`', 'code', 'CRITIQUE, STANDARD (vide tant que l\'incident n\'est pas classé)'],
        ['`incidents.statut`', 'code', 'SIGNALE, ACCUSE, TRANSMIS, RESOLU'],
        ['`parametres_gouvernance.mode`, `demandes_modification.statut`', 'code', 'voir le manuel de l\'administrateur (gouvernance des attributs) ; demandes : SOUMISE, EN_REVUE, ACCEPTEE, REFUSEE'],
    ]
    L.tableau([['Colonne', 'Nature', 'Valeurs']] + enumerations + codes, largeurs=(5.6, 2.2, 8.5), taille=8)

    L.h1('Annexe B. Ce que le dictionnaire ne couvre pas')
    L.puces([
        "Les **données de référence** (liste des régions, districts et aires de santé ; catalogue des modules de formation ; rôles et permissions) : elles sont chargées par `npm run seed:catalogue` ; leur contenu est décrit dans le manuel de l'administrateur (partie 4.5).",
        "Le **modèle FHIR** d'échange avec les autres systèmes (livrable D3) : il fera l'objet d'un document distinct, quand l'accès à la liste des formations sanitaires (MFL) aura permis de le tester.",
        "Les **traitements** (règles de validation, calculs des tableaux de bord, détection des doublons) : ils sont décrits dans le guide de l'utilisateur et le manuel de procédures.",
    ])
    L.enregistrer(SORTIE)
    print('Écrit :', SORTIE)


main()
