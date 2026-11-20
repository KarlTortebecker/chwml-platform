"""Génère le rapport de maintenance (livrable D8) : rapport mensuel ou rapport consolidé de fin de période.

Ce qui se calcule seul : le journal des modifications (historique du dépôt) et, à partir du fichier de données du
mois, le journal des tickets, le respect des délais et la disponibilité. Ce que le dépôt ne peut pas savoir
(tickets, indisponibilités, sauvegardes réellement faites, versions relevées sur le serveur, difficultés des
utilisateurs, décisions en attente) se saisit dans le fichier de données :
  - une rubrique ABSENTE s'affiche « À renseigner » (jamais « aucun ») ; une liste vide [] s'affiche « Aucun … » ;
  - une donnée illisible ou incohérente arrête la génération avec la liste des erreurs ;
  - un doute (coupure sans incident, sauvegardes manquantes sans échec déclaré, dates hors du mois…) devient un
    « point à vérifier » en tête du rapport, qui reste alors « Brouillon ».

Usage :
  Mensuel :   python tools/livrables/rapport-maintenance.py --mois 2026-12 --donnees docs/livrables/donnees-maintenance-2026-12.json
  Provisoire (mois non terminé) : ajouter --provisoire
  Consolidé : python tools/livrables/rapport-maintenance.py --du 2026-12 --au 2027-05 --dossier docs/livrables
              (lit donnees-maintenance-AAAA-MM.json de chaque mois ; reporter dans chaque fichier les tickets encore ouverts)
Options : --branche (origin/dev ; faire « git fetch » avant), --sortie fichier.docx, --strict (refuse tout brouillon)
Dates des données : AAAA-MM-JJTHH:MM, heure du Cameroun (UTC+1) ; un fuseau explicite est converti.
Disponibilité : voir docker/scripts/sonde.sh et tools/livrables/disponibilite-journal.py.
Modèle du fichier de données : docs/livrables/modele-donnees-maintenance.json
Dépendance : pip install python-docx
"""
import argparse
import calendar
import datetime as dt
import json
import math
import os
import re
import subprocess
import sys
import unicodedata

sys.path.insert(0, os.path.dirname(__file__))
from _docx import Livrable  # noqa: E402

RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
FUSEAU = dt.timezone(dt.timedelta(hours=1))  # heure du Cameroun
MOIS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
OBJECTIF = 0.995

# Délais du manuel de gouvernance (POS-08, service d'assistance) : accusé de réception sous 72 heures ouvrables ;
# incident critique (perte de données, indisponibilité de la plateforme, faille de sécurité) résolu ou transmis au
# fournisseur sous 72 heures ; incident standard résolu sous 5 jours. Comptés ici en heures et jours calendaires
# (les jours ouvrables ne sont pas distingués : lecture plus sévère). À confirmer comme délais « convenus » du contrat.
GRILLE = {
    'critique': ('Critique', 'Perte de données, indisponibilité de la plateforme, faille de sécurité', 72, 3),
    'standard': ('Standard', 'Tout autre incident : échec de connexion, erreur de saisie, comportement inattendu, question', 72, 5),
}
ALIAS_GRAVITE = {'mineur': 'standard', 'mineure': 'standard', 'elevee': 'standard', 'eleve': 'standard', 'question': 'standard',
                 'demande': 'standard', 'question ou demande': 'standard'}
A_RENSEIGNER = 'À renseigner'
DOMAINES = {
    'geospatial': 'Cartographie', 'analytique': 'Tableaux de bord', 'analytics': 'Tableaux de bord', 'dashboard': 'Tableaux de bord',
    'import': 'Import des agents', 'ascp': 'Fiches des agents', 'agents': 'Fiches des agents', 'acces': 'Comptes et rôles',
    'users': 'Comptes et rôles', 'mfl': 'Formations sanitaires (MFL)', 'audit': "Journal d'audit", 'doublons': 'Doublons',
    'formulaire': 'Outil de collecte', 'geographie': 'Référentiel géographique', 'geo': 'Référentiel géographique',
    'referentiel': 'Référentiel géographique', 'demandes': 'Demandes de modification', 'validation': 'Validation des fiches',
    'i18n': 'Langues', 'ci': 'Déploiement', 'deploy': 'Déploiement', 'charte': 'Présentation', 'ui': 'Présentation',
    'layout': 'Présentation', 'offline': 'Utilisation hors ligne', 'mobile': 'Utilisation hors ligne', 'db': 'Base de données',
    'entities': 'Base de données', 'auth': 'Connexion', 'docs': 'Documentation', 'docker': 'Déploiement',
}
CONTROLES = re.compile('[\x00-\x08\x0b\x0c\x0e-\x1f]')


def fatal(message):
    sys.exit(message)


def dossier_sortie(sortie):
    try:
        os.makedirs(os.path.dirname(os.path.abspath(sortie)), exist_ok=True)
    except OSError as e:
        fatal(f'Dossier de sortie impossible : {sortie} ({e.strerror})')


def neutre(x):
    """Texte de donnée affiché tel quel : ni gras ni code en ligne (balises du générateur Word)."""
    return CONTROLES.sub('', str(x)).replace('**', '').replace('`', "'")


def sans_accent(s):
    return unicodedata.normalize('NFD', str(s)).encode('ascii', 'ignore').decode().lower().strip()


def nettoyer(x):
    if isinstance(x, str):
        return CONTROLES.sub('', x)
    if isinstance(x, dict):
        return {k: nettoyer(v) for k, v in x.items()}
    if isinstance(x, list):
        return [nettoyer(v) for v in x]
    return x


def charger(chemin):
    def refuser(c):
        raise ValueError(f'valeur {c} interdite')
    try:
        with open(chemin, encoding='utf-8-sig') as f:  # utf-8-sig : fichier enregistré avec BOM (Bloc-notes)
            texte = f.read()
    except OSError as e:
        fatal(f'Fichier de données illisible : {chemin} ({e.strerror})')
    try:
        d = json.loads(texte, parse_constant=refuser)
    except ValueError as e:
        fatal(f'{chemin} : JSON invalide ({e}). Vérifier virgules, guillemets et accolades.')
    if not isinstance(d, dict):
        fatal(f'{chemin} : un objet JSON (entre accolades) est attendu à la racine.')
    return nettoyer({k: v for k, v in d.items() if v is not None and not k.startswith('_')})


# --------------------------------------------------------------------------- validation
class Controle:
    def __init__(self):
        self.erreurs, self.avertissements = [], []

    def e(self, m):
        self.erreurs.append(m)

    def a(self, m):
        self.avertissements.append(m)


def lire_date(valeur, chemin, c, heure=True):
    if valeur in (None, ''):
        return None
    if not isinstance(valeur, str):
        c.e(f'{chemin} : date illisible ({valeur!r})')
        return None
    v = valeur.strip().replace(' ', 'T', 1) if re.fullmatch(r'\d{4}-\d{2}-\d{2} \d{2}:\d{2}.*', valeur.strip()) else valeur.strip()
    if heure and not re.search(r'T\d{2}:\d{2}', v):
        c.e(f'{chemin} : heure obligatoire (AAAA-MM-JJTHH:MM), reçu « {valeur} »')
        return None
    try:
        d = dt.datetime.fromisoformat(v)
    except ValueError:
        c.e(f'{chemin} : date illisible « {valeur} » (attendu AAAA-MM-JJTHH:MM)')
        return None
    if d.tzinfo:
        d = d.astimezone(FUSEAU).replace(tzinfo=None)
    if d > dt.datetime.now() + dt.timedelta(minutes=5):
        c.e(f'{chemin} : date dans le futur « {valeur} »')
    return d


def contient_exemple(x):
    if isinstance(x, str):
        return 'EXEMPLE' in x.upper()
    if isinstance(x, dict):
        return any(contient_exemple(v) for v in x.values())
    if isinstance(x, list):
        return any(contient_exemple(v) for v in x)
    return False


def objet(x, chemin, c):
    if not isinstance(x, dict):
        c.e(f'{chemin} : un objet (entre accolades) est attendu')
        return None
    return x


def liste(donnees, cle, c):
    v = donnees.get(cle)
    if v is None:
        return None
    if not isinstance(v, list):
        c.e(f'{cle} : une liste est attendue')
        return None
    return [x for i, x in enumerate(v) if objet(x, f'{cle}[{i}]', c) is not None]


def texte(x, chemin, c, obligatoire=True):
    if x in (None, ''):
        if obligatoire:
            c.e(f'{chemin} : obligatoire')
        return None
    if not isinstance(x, (str, int, float)) or isinstance(x, bool):
        c.e(f'{chemin} : un texte est attendu')
        return None
    return str(x)


def entier(v, chemin, c, maxi=None):
    if isinstance(v, bool) or not isinstance(v, (int, float)) or v < 0 or (maxi is not None and v > maxi) or v != int(v):
        c.e(f'{chemin} : entier entre 0 et {maxi if maxi is not None else "…"} attendu, reçu {v!r}')
        return None
    return int(v)


def en_periode(d, debut, fin):
    return d is not None and debut <= d < fin


def valider(donnees, debut, fin, minutes, c):
    """Contrôle et normalise `donnees` en place pour la période [debut, fin[ ; erreurs et avertissements dans `c`."""
    if contient_exemple(donnees):
        c.e('Le fichier contient encore des valeurs « EXEMPLE » du modèle : les remplacer ou supprimer la rubrique.')
    if 'commentaire' in donnees:
        texte(donnees['commentaire'], 'commentaire', c, False)

    tickets = liste(donnees, 'tickets', c)
    if tickets is not None:
        ids = set()
        for i, t in enumerate(tickets):
            n = f'tickets[{i}]' + (f' ({t["id"]})' if t.get('id') else '')
            tid, titre = texte(t.get('id'), f'{n}.id', c), texte(t.get('titre'), f'{n}.titre', c)
            if tid in ids:
                c.e(f'{n} : identifiant en double')
            ids.add(tid)
            g = sans_accent(t.get('gravite')) if isinstance(t.get('gravite'), str) else ''
            g = ALIAS_GRAVITE.get(g, g)
            if g not in GRILLE:
                c.e(f'{n} : gravité « {t.get("gravite")} » inconnue (attendu : {", ".join(GRILLE)})')
            t['gravite'] = g
            r = lire_date(t.get('recu'), f'{n}.recu', c)
            if t.get('recu') in (None, ''):
                c.e(f'{n} : « recu » obligatoire')
            p = lire_date(t.get('premiere_reponse'), f'{n}.premiere_reponse', c)
            s = lire_date(t.get('resolu'), f'{n}.resolu', c)
            if r and p and p < r:
                c.e(f'{n} : première réponse avant la réception')
            if r and s and s < r:
                c.e(f'{n} : résolution avant la réception')
            if s and not p:
                c.e(f'{n} : ticket résolu sans date de première réponse')
            if p and s and s < p:
                c.e(f'{n} : résolution avant la première réponse')
            t['_r'], t['_p'], t['_s'], t['_titre'] = r, p, s, titre
            if r and r < fin and s and s < debut:
                c.a(f'Ticket {tid} : résolu avant le début de la période, il n\'y figure pas (le reporter seulement s\'il était encore ouvert).')
            if r and r >= fin:
                c.a(f'Ticket {tid} : reçu après la fin de la période, il n\'y figure pas.')

    d = donnees.get('disponibilite')
    if d is not None and objet(d, 'disponibilite', c) is not None:
        subie = entier(d.get('indisponibilite_subie_minutes'), 'disponibilite.indisponibilite_subie_minutes', c, minutes)
        plan = entier(d.get('indisponibilite_planifiee_minutes', 0), 'disponibilite.indisponibilite_planifiee_minutes', c, minutes)
        texte(d.get('source_mesure'), 'disponibilite.source_mesure', c)
        if d.get('detail') is not None:
            texte(d['detail'], 'disponibilite.detail', c, False)
        if subie is not None and plan is not None and subie + plan >= minutes:
            c.e('disponibilite : indisponibilités égales ou supérieures à la durée de la période')
        if subie and not donnees.get('incidents') and 'incidents' in donnees:
            c.a(f'{subie} minutes d\'indisponibilité subie mais aucun incident déclaré : cause à documenter.')
        if subie and subie >= 240 and 'incidents' in donnees and not any(isinstance(i, dict) and i.get('majeur') is True for i in donnees['incidents']):
            c.a('Indisponibilité subie de 4 h ou plus : vérifier si un incident majeur doit être déclaré (rapport sous 48 h).')

    inc = liste(donnees, 'incidents', c)
    for i, x in enumerate(inc or []):
        n = f'incidents[{i}]'
        texte(x.get('titre'), f'{n}.titre', c)
        dd = lire_date(x.get('date'), f'{n}.date', c, heure=False)
        if dd and not en_periode(dd, debut, fin):
            c.a(f'Incident « {x.get("titre")} » : daté du {dd:%d/%m/%Y}, hors de la période.')
        if 'majeur' in x and not isinstance(x['majeur'], bool):
            c.e(f'{n}.majeur : true ou false attendu (sans guillemets)')
        for k in ('duree', 'cause'):
            if x.get(k) is not None:
                texte(x[k], f'{n}.{k}', c, False)
        if x.get('majeur') is True:
            x['_detecte'] = lire_date(x.get('detecte_le'), f'{n}.detecte_le', c)
            if x.get('detecte_le') in (None, ''):
                c.e(f'{n} : incident majeur, « detecte_le » obligatoire')
            rap = x.get('rapport_48h')
            if rap is not None and objet(rap, f'{n}.rapport_48h', c) is not None:
                x['_remis'] = lire_date(rap.get('remis_le'), f'{n}.rapport_48h.remis_le', c)
                if x.get('_detecte') and x.get('_remis') and x['_remis'] < x['_detecte']:
                    c.e(f'{n} : rapport remis avant la détection')
            else:
                x['_remis'] = None

    for cle in ('actions', 'interventions_donnees', 'difficultes', 'decisions', 'notes_de_version'):
        for i, x in enumerate(liste(donnees, cle, c) or []):
            n = f'{cle}[{i}]'
            obligatoires = {'actions': ('type', 'action'), 'interventions_donnees': ('date', 'nature'), 'difficultes': ('difficulte',),
                            'decisions': ('sujet', 'decision'), 'notes_de_version': ('version', 'resume')}[cle]
            for k in obligatoires:
                texte(x.get(k), f'{n}.{k}', c)
            for k in ('date', 'depuis'):
                if x.get(k) is not None:
                    dd = lire_date(x[k], f'{n}.{k}', c, heure=False)
                    if k == 'date' and dd and cle in ('actions', 'interventions_donnees') and not en_periode(dd, debut, fin):
                        c.a(f'{cle} « {x.get(obligatoires[1], "")} » : datée du {dd:%d/%m/%Y}, hors de la période.')

    s = donnees.get('sauvegardes')
    if s is not None and objet(s, 'sauvegardes', c) is not None:
        pl = entier(s.get('planifiees'), 'sauvegardes.planifiees', c)
        re_ = entier(s.get('reussies'), 'sauvegardes.reussies', c)
        ech = s.get('echecs')
        if ech is None:
            c.e('sauvegardes.echecs : à renseigner (nombre ; 0 si aucun échec)')
        elif isinstance(ech, bool) or not isinstance(ech, (int, str)):
            c.e('sauvegardes.echecs : nombre ou texte attendu')
        if pl is not None and re_ is not None and re_ > pl:
            c.e('sauvegardes : plus de réussites que de sauvegardes prévues')
        jours = (min(fin, dt.datetime.now()) - debut).days if fin > dt.datetime.now() else (fin - debut).days
        if pl is not None and re_ is not None:
            if pl != jours:
                c.a(f'Sauvegardes : {pl} prévues pour {jours} jours : la sauvegarde est quotidienne.')
            if re_ < pl and ech in (0, '0', 'aucun', 'Aucun'):
                c.a('Sauvegardes : moins de réussites que de prévues, mais aucun échec déclaré.')
        rt = s.get('restauration_testee')
        if rt not in (None, False):
            if objet(rt, 'sauvegardes.restauration_testee', c) is not None:
                for k in ('date', 'fichier', 'resultat'):
                    texte(rt.get(k), f'sauvegardes.restauration_testee.{k}', c)
                dd = lire_date(rt.get('date'), 'sauvegardes.restauration_testee.date', c, heure=False)
                if dd and not en_periode(dd, debut, fin):
                    c.a(f'Test de restauration daté du {dd:%d/%m/%Y}, hors de la période.')
        for k in ('copie_hors_serveur', 'preuve'):
            if s.get(k) is not None:
                texte(s[k], f'sauvegardes.{k}', c, False)

    deps = donnees.get('deploiements')
    if deps is None and 'version_deployee' in donnees:
        if isinstance(donnees['version_deployee'], dict):
            deps = [donnees['version_deployee']]
        else:
            c.e('version_deployee : un objet {version, date} est attendu (ou utiliser « deploiements » : une liste)')
    if deps is not None:
        if not isinstance(deps, list):
            c.e('deploiements : une liste est attendue')
            deps = []
        out = []
        for i, x in enumerate(deps):
            if objet(x, f'deploiements[{i}]', c) is None:
                continue
            texte(x.get('version'), f'deploiements[{i}].version', c)
            x['_date'] = lire_date(x.get('date'), f'deploiements[{i}].date', c, heure=False)
            if x.get('version') and subprocess.run(['git', 'cat-file', '-e', f'{x["version"]}^{{commit}}'], cwd=RACINE, capture_output=True).returncode != 0:
                c.a(f'Version déployée « {x["version"]} » introuvable dans le dépôt local (faire « git fetch »).')
            out.append(x)
        donnees['_deploiements'] = out
    return c


# --------------------------------------------------------------------------- calculs
def analyser_tickets(tickets, debut, fin):
    """`fin` est exclusive. Listes reçus / résolus / ouverts et dépassements de délai."""
    res = {'recus': [], 'resolus': [], 'ouverts': [], 'depassements': []}
    for t in tickets or []:
        r, p, s = t['_r'], t['_p'], t['_s']
        _, _, h, j = GRILLE[t['gravite']]
        t['_ouvert'] = r < fin and (s is None or s >= fin)
        if debut <= r < fin:
            res['recus'].append(t)
        if s and debut <= s < fin:
            res['resolus'].append(t)
        if t['_ouvert']:
            res['ouverts'].append(t)
        if r >= fin:
            continue

        def ajouter(nature, detail, echeance):
            res['depassements'].append({'ticket': t, 'nature': nature, 'detail': detail, 'ancien': echeance < debut})

        seuil_p, seuil_s = r + dt.timedelta(hours=h), r + dt.timedelta(days=j)
        if p is not None and p < fin:
            if p - r > dt.timedelta(hours=h) and debut <= p < fin:
                ajouter('première réponse', f'{fr((p - r).total_seconds() / 3600, 1)} h pour {h} h', seuil_p)
        elif fin > seuil_p:
            ajouter('première réponse (toujours en attente)', f'{fr((fin - r).total_seconds() / 3600, 1)} h sans réponse pour {h} h', seuil_p)
        if s is not None and s < fin:
            if s - r > dt.timedelta(days=j) and debut <= s < fin:
                ajouter('résolution', f'{fr((s - r).total_seconds() / 86400, 1)} j pour {j} j', seuil_s)
        elif fin > seuil_s:
            ajouter('résolution (toujours en attente)', f'{fr((fin - r).total_seconds() / 86400, 1)} j ouverts pour {j} j', seuil_s)
    return res


def disponibilite(d, minutes):
    """Disponibilité hors maintenance planifiée, tronquée (jamais arrondie vers le haut) à 3 décimales."""
    plan = d.get('indisponibilite_planifiee_minutes', 0)
    subie = d['indisponibilite_subie_minutes']
    base = minutes - plan
    budget = (1 - OBJECTIF) * base
    return {'taux': math.floor((1 - subie / base) * 100000) / 1000, 'budget': budget, 'atteint': subie <= budget,
            'planifiee': plan, 'subie': subie, 'base': base}


def fr(x, d=3):
    return f'{x:.{d}f}'.replace('.', ',')


def jjmmaaaa(d):
    return d.strftime('%d/%m/%Y') if d else '—'


def git(*args):
    return subprocess.run(['git', *args], cwd=RACINE, capture_output=True, text=True, encoding='utf-8')


def journal_git(branche, debut, fin_excl):
    """Modifications créées pendant la période (date de création, heure du Cameroun), hors fusions."""
    if git('rev-parse', '--is-shallow-repository').stdout.strip() == 'true':
        fatal("Dépôt cloné partiellement : l'historique est incomplet. Récupérer tout l'historique (git fetch --unshallow).")
    if git('rev-parse', '--verify', '--quiet', branche).returncode != 0:
        fatal(f'Branche « {branche} » introuvable. Faire « git fetch origin » ou indiquer --branche.')
    out = git('log', branche, '--no-merges', f'--since={debut:%Y-%m-%dT%H:%M:%S}+01:00', f'--until={fin_excl:%Y-%m-%dT%H:%M:%S}+01:00',
              '--pretty=%h|%cI|%s').stdout
    commits = []
    for l in out.splitlines():
        if l.count('|') >= 2:
            h, d, m = l.split('|', 2)
            commits.append((h, dt.datetime.fromisoformat(d).astimezone(FUSEAU).strftime('%Y-%m-%d'), m))
    tete = git('log', '-1', '--pretty=%h|%cI', branche).stdout.strip().split('|')
    return commits, (tete[0], jjmmaaaa(dt.datetime.fromisoformat(tete[1]).astimezone(FUSEAU))) if len(tete) == 2 else None


def classer(message):
    m = re.match(r'(\w+)(?:\(([^)]+)\))?!?:\s*(.*)', message, re.I)
    if not m:
        return 'autre', '', message
    return m.group(1).lower(), m.group(2) or '', m.group(3)


def domaine(scope):
    cles = [DOMAINES.get(s.strip().lower()) for s in scope.split(',') if s.strip()]
    cles = [k for k in cles if k]
    return ' / '.join(dict.fromkeys(cles)) if cles else 'Autre'


# --------------------------------------------------------------------------- rendu
class Rapport:
    def __init__(self, titre, periode, reference, version, statut, brouillon):
        self.L = Livrable(titre, periode, reference, version + (' — BROUILLON' if brouillon else ''), statut)
        self.L.sommaire()

    def vide(self, message="Rubrique à compléter à partir de l'exploitation (fichier de données)."):
        self.L.encadre(A_RENSEIGNER, message)


def points_a_verifier(R, avertissements):
    if avertissements:
        R.L.encadre('Points à vérifier avant transmission.', ' '.join(f'({i}) {neutre(a)}' for i, a in enumerate(avertissements, 1)), couleur='FDECEC')


def rubrique_tickets(R, an, jusqua):
    L = R.L
    lignes = [['Gravité', 'Reçus', 'Résolus', 'En attente', '0-7 j', '8-30 j', 'Plus de 30 j']]
    tot = [0] * 6
    for cle, (nom, *_r) in GRILLE.items():
        ouv = [t for t in an['ouverts'] if t['gravite'] == cle]
        ages = [(jusqua - t['_r']).total_seconds() / 86400 for t in ouv]
        v = [sum(1 for t in an['recus'] if t['gravite'] == cle), sum(1 for t in an['resolus'] if t['gravite'] == cle), len(ouv),
             sum(1 for a in ages if a <= 7), sum(1 for a in ages if 7 < a <= 30), sum(1 for a in ages if a > 30)]
        tot = [a + b for a, b in zip(tot, v)]
        lignes.append([nom] + v)
    lignes.append(['**Total**'] + [f'**{x}**' for x in tot])
    L.tableau(lignes, largeurs=(4.2, 2, 2, 2.3, 1.9, 1.9, 2))
    L.p("Âge des tickets en attente calculé à la fin de la période. Les tickets encore ouverts doivent être reportés dans le fichier de données du mois suivant.", italique=True)
    ouv = sorted(an['ouverts'], key=lambda t: t['_r'])
    if ouv:
        L.h2('Tickets en attente en fin de période')
        L.tableau([['N°', 'Objet', 'Gravité', 'Reçu le', 'Première réponse', 'Âge (jours)']] + [
            [neutre(t['id']), neutre(t['_titre']), GRILLE[t['gravite']][0], jjmmaaaa(t['_r']),
             (f'{fr((t["_p"] - t["_r"]).total_seconds() / 3600, 1)} h' if t['_p'] and t['_p'] < jusqua else 'aucune'),
             f'{(jusqua - t["_r"]).total_seconds() / 86400:.0f}'] for t in ouv], largeurs=(1.7, 6.2, 2.3, 2.3, 2.1, 1.7), taille=9)
    traites = list({t['id']: t for t in sorted(an['recus'] + an['resolus'], key=lambda t: t['_r']) if not t['_ouvert']}.values())
    if traites:
        L.h2('Tickets traités dans la période')
        L.tableau([['N°', 'Objet', 'Gravité', 'Reçu le', 'Résolu le']] + [
            [neutre(t['id']), neutre(t['_titre']), GRILLE[t['gravite']][0], jjmmaaaa(t['_r']), jjmmaaaa(t['_s'])] for t in traites], largeurs=(1.7, 7.6, 2.4, 2.3, 2.3), taille=9)


def rubrique_delais(R, an):
    L = R.L
    L.p("Délais du manuel de gouvernance (POS-08, annexe A) : accusé de réception sous 72 heures, incident critique résolu ou transmis au fournisseur sous 72 heures, incident standard résolu sous 5 jours. Ils sont comptés ici en heures et jours **calendaires** (lecture plus sévère que les jours ouvrables) et restent **à confirmer comme délais convenus** avec le MINSANTE. Un ticket compte comme dépassement si sa première réponse ou sa résolution arrive trop tard, ou si l'attente dure déjà plus que le délai.")
    d = an['depassements']
    if not d:
        L.p('Aucun dépassement sur la période.', gras=True)
        return
    L.p(f'**{len({x["ticket"]["id"] for x in d})} ticket(s) concerné(s), {len(d)} dépassement(s).** « Déjà signalé » : le délai était déjà dépassé avant le début de la période.')
    L.tableau([['N°', 'Gravité', 'Délai', 'Constat', 'Signalé']] + [
        [neutre(x['ticket']['id']), GRILLE[x['ticket']['gravite']][0], x['nature'], x['detail'], 'déjà signalé' if x['ancien'] else 'nouveau'] for x in d],
        largeurs=(1.7, 2.3, 4.6, 5.2, 2.5), taille=9)


def rubrique_versions(R, commits, deploiements, tete, branche, debut, fin_aff, notes):
    L = R.L
    if deploiements:
        L.h2('Versions déployées sur le serveur')
        lignes = [['Version', 'Date', 'Modifications depuis la version précédente', 'Source du relevé']]
        prec = None
        for x in deploiements:
            n = '—'
            if prec and git('cat-file', '-e', f'{x["version"]}^{{commit}}').returncode == 0 and git('cat-file', '-e', f'{prec}^{{commit}}').returncode == 0:
                n = git('rev-list', '--count', '--no-merges', f'{prec}..{x["version"]}').stdout.strip() or '—'
            lignes.append([neutre(x['version']), jjmmaaaa(x.get('_date')), n, neutre(x.get('source', ''))])
            prec = x['version']
        L.tableau(lignes, largeurs=(3, 2.5, 5.5, 5.3), taille=9)
    else:
        R.vide('Versions présentes sur le serveur pendant la période : à relever (`git rev-parse --short HEAD` sur le serveur) et à saisir dans « deploiements ».')
    L.h2('Résumé pour le MINSANTE')
    if notes:
        L.tableau([['Version', 'Ce qui change pour les utilisateurs']] + [[neutre(n['version']), neutre(n['resume'])] for n in notes], largeurs=(3, 13.3))
    else:
        R.vide('Résumé, en langage courant, de ce qui a changé pour les utilisateurs : à saisir dans « notes_de_version ».')
    L.h2('Journal technique des modifications')
    L.p(f'Modifications **créées** du {jjmmaaaa(debut)} au {jjmmaaaa(fin_aff)} (heure du Cameroun) et présentes dans la branche `{branche}`, hors fusions. '
        + (f'Tête de la branche : `{tete[0]}` du {tete[1]}. ' if tete else '')
        + "Une modification présente dans la branche n'est en service qu'une fois déployée. Cette liste dépend de la dernière récupération du dépôt (`git fetch`).")
    if not commits:
        L.p('Aucune modification créée sur la période.', gras=True)
        return
    groupes = {'feat': ('Évolutions', []), 'fix': ('Corrections', [])}
    autres = []
    for h, d, msg in commits:
        t, scope, tx = classer(msg)
        (groupes[t][1] if t in groupes else autres).append((d, h, domaine(scope), neutre(tx if t in groupes else msg)))
    for t, (titre, items) in groupes.items():
        if items:
            L.h2(f'{titre} ({len(items)})')
            L.tableau([['Date', 'Référence technique', 'Domaine', 'Contenu technique']] + [list(i) for i in items], largeurs=(2.2, 2.4, 3.2, 8.5), taille=8.5)
    annul = [a for a in autres if re.match(r'revert', a[3], re.I)]
    if annul:
        L.h2(f'Annulations ({len(annul)})')
        L.tableau([['Date', 'Référence technique', 'Modification annulée']] + [[a[0], a[1], a[3]] for a in annul], largeurs=(2.2, 2.4, 11.7), taille=8.5)
    L.p(f'Autres modifications : {len(autres) - len(annul)} (documentation, outillage, tests, mise en forme, refonte interne).')


def glossaire(R):
    R.L.h1('Annexe B. Quelques termes')
    R.L.tableau([['Terme', 'Sens dans ce rapport'],
                 ['Ticket', "Demande d'assistance ou signalement d'une anomalie, enregistré et suivi jusqu'à sa résolution."],
                 ['Cause racine', "Origine réelle d'un incident, au-delà de son symptôme (exemple : le disque plein, pas « le site est lent »)."],
                 ['Disponibilité', "Part du temps pendant lequel le service répond, hors maintenance annoncée à l'avance."],
                 ['Sonde', "Contrôle automatique qui interroge le service à intervalle régulier pour savoir s'il répond."],
                 ['Version', 'État du logiciel à un moment donné, identifié par un code court et une date de déploiement.'],
                 ['Référence technique', "Code court d'une modification du logiciel ; sert aux informaticiens, pas de numéro de version."],
                 ['Sauvegarde / restauration', "Copie des données pour les retrouver après une panne ; la restauration d'essai prouve que la copie est utilisable."],
                 ['Incident majeur', "Service indisponible quatre heures consécutives ou plus, ou perte, altération ou exposition de données personnelles ; fait l'objet d'un rapport sous 48 heures (définition proposée, à arrêter avec le MINSANTE)."]],
                largeurs=(3.8, 12.5))


def annexe_grille(R):
    R.L.h1('Annexe A. Gravité et délais (manuel de gouvernance, POS-08)')
    R.L.tableau([['Gravité', 'Définition', 'Accusé de réception', 'Résolution ou transmission']] + [
        [nom, defin, f'{h} h', f'{j} j'] for nom, defin, h, j in GRILLE.values()], largeurs=(3.2, 7.4, 2.7, 3))
    R.L.p("Délais du manuel de gouvernance, comptés ici en heures et jours calendaires. À confirmer avec le MINSANTE et CHAI comme délais convenus avant le début de la période de maintenance ; la grille confirmée remplacera celle-ci dans tous les rapports.", italique=True)


def verdict_dispo(disp):
    return f'{fr(disp["taux"])} % — objectif {fr(OBJECTIF * 100, 1)} % : {"atteint" if disp["atteint"] else "NON ATTEINT"}'


def periode(annee, mois_debut, mois_fin, provisoire):
    debut = dt.datetime(annee, mois_debut, 1)
    fin = dt.datetime(annee + (mois_fin == 12), mois_fin % 12 + 1, 1)
    if dt.datetime.now() < fin and not provisoire:
        fatal(f"La période n'est pas terminée (fin le {fin - dt.timedelta(days=1):%d/%m/%Y}). Ajouter --provisoire pour un rapport d'étape.")
    arret = min(fin, dt.datetime.now().replace(microsecond=0)) if provisoire else fin
    return debut, fin, arret


def valider_mois_arg(v, nom):
    if not re.fullmatch(r'\d{4}-(0[1-9]|1[0-2])', v or ''):
        fatal(f'{nom} : format AAAA-MM attendu (exemple 2026-12), reçu « {v} »')
    return int(v[:4]), int(v[5:])


# --------------------------------------------------------------------------- mensuel
def mensuel(a):
    annee, mois = valider_mois_arg(a.mois, '--mois')
    debut, fin, arret = periode(annee, mois, mois, a.provisoire)
    minutes = int((arret - debut).total_seconds() // 60)
    donnees = charger(a.donnees) if a.donnees else {}
    c = Controle()
    valider(donnees, debut, fin, minutes, c)
    if c.erreurs:
        fatal('Fichier de données refusé :\n  - ' + '\n  - '.join(c.erreurs))
    an = analyser_tickets(donnees.get('tickets'), debut, arret) if 'tickets' in donnees else None
    commits, tete = journal_git(a.branche, debut, arret)
    rubriques = ['tickets', 'disponibilite', 'incidents', 'actions', 'interventions_donnees', 'sauvegardes', 'difficultes', 'decisions', 'notes_de_version']
    manquantes = [r for r in rubriques if r not in donnees] + ([] if donnees.get('_deploiements') is not None else ['deploiements'])
    brouillon = bool(manquantes or c.avertissements or a.provisoire)
    if a.strict and brouillon:
        fatal('--strict : rapport refusé.' + (f'\n  Rubriques à renseigner : {", ".join(manquantes)}' if manquantes else '') + ''.join(f'\n  - {x}' for x in c.avertissements))
    libelle = f'{MOIS_FR[mois - 1]} {annee}'
    sortie = a.sortie or os.path.join(RACINE, 'docs', 'livrables', f'D8-rapport-maintenance-{a.mois}{"-provisoire" if a.provisoire else ""}.docx')
    dossier_sortie(sortie)

    R = Rapport('Rapport mensuel de maintenance', f'Période : {libelle}' + (f' (provisoire, arrêté au {arret:%d/%m/%Y})' if a.provisoire else ''),
                f'LMASC-D8-{a.mois}', f'{"Provisoire" if a.provisoire else "1.0"} — édité le {dt.date.today():%d/%m/%Y}',
                'Établi par SNT Partners — à valider avant transmission au MINSANTE et à CHAI', brouillon)
    L = R.L
    points_a_verifier(R, c.avertissements)
    disp = disponibilite(donnees['disponibilite'], minutes) if 'disponibilite' in donnees else None
    sauv = donnees.get('sauvegardes')
    incidents = donnees.get('incidents')
    deps = donnees.get('_deploiements')
    rt = sauv.get('restauration_testee') if sauv else None
    nb = lambda t: sum(1 for x in commits if classer(x[2])[0] == t)

    L.h1('1. Synthèse')
    L.tableau([
        ['Indicateur', 'Valeur'],
        ['Tickets reçus / résolus / en attente en fin de période', f'{len(an["recus"])} / {len(an["resolus"])} / {len(an["ouverts"])}' if an else A_RENSEIGNER],
        ['Tickets en dépassement de délai (POS-08)', str(len({x['ticket']['id'] for x in an['depassements']})) if an else A_RENSEIGNER],
        ['Disponibilité du service', verdict_dispo(disp) if disp else A_RENSEIGNER],
        ['Incidents (dont majeurs)', f'{len(incidents)} ({sum(1 for i in incidents if i.get("majeur") is True)})' if incidents is not None else A_RENSEIGNER],
        ['Version présente sur le serveur en fin de période', neutre(deps[-1]['version']) if deps else A_RENSEIGNER],
        ['Modifications créées (évolutions / corrections)', f'{nb("feat")} / {nb("fix")}'],
        ['Sauvegardes réussies / prévues', f'{sauv["reussies"]} / {sauv["planifiees"]}' if sauv else A_RENSEIGNER],
        ['Test de restauration', (f'{neutre(rt["date"])} : {neutre(rt["resultat"])}' if isinstance(rt, dict) else ('Non réalisé ce mois' if rt is False else A_RENSEIGNER)) if sauv else A_RENSEIGNER],
    ], largeurs=(8.5, 7.8))
    if donnees.get('commentaire'):
        L.p(neutre(donnees['commentaire']))

    L.h1("2. Journal des tickets d'assistance")
    rubrique_tickets(R, an, arret) if an else R.vide()
    L.h1('3. Respect des délais (POS-08)')
    rubrique_delais(R, an) if an else R.vide()

    L.h1('4. Disponibilité du système')
    L.p(f'Objectif : {fr(OBJECTIF * 100, 1)} % du temps, hors maintenance planifiée annoncée.' + (' **Rapport provisoire : calcul sur la période écoulée.**' if a.provisoire else ''))
    if not disp:
        R.vide()
    else:
        L.tableau([
            ['Mesure', 'Valeur'],
            ['Durée de la période', f'{minutes} minutes'],
            ['Maintenance planifiée (annoncée)', f'{disp["planifiee"]} minutes'],
            ['Indisponibilité subie', f'{disp["subie"]} minutes'],
            ['Indisponibilité maximale admise', f'{math.floor(disp["budget"])} minutes ({fr((1 - OBJECTIF) * 100, 1)} % de {disp["base"]} minutes)'],
            ['Disponibilité', f'{fr(disp["taux"])} % (valeur tronquée, non arrondie)'],
            ['Verdict', 'Objectif atteint' if disp['atteint'] else '**OBJECTIF NON ATTEINT**'],
            ['Source de la mesure', neutre(donnees['disponibilite']['source_mesure'])],
        ], largeurs=(7, 9.3))
        if donnees['disponibilite'].get('detail'):
            L.p(neutre(donnees['disponibilite']['detail']))

    L.h1('5. Incidents et causes racines')
    if incidents is None:
        R.vide()
    elif not incidents:
        L.p('Aucun incident sur la période.', gras=True)
    else:
        L.tableau([['Date', 'Incident', 'Durée', 'Cause racine', 'Majeur']] + [
            [neutre(i.get('date', '')), neutre(i['titre']), neutre(i.get('duree', '')), neutre(i.get('cause', '')), 'oui' if i.get('majeur') is True else 'non'] for i in incidents], largeurs=(2, 5, 2, 5.6, 1.7), taille=9)
        majeurs = [i for i in incidents if i.get('majeur') is True]
        if majeurs:
            L.h2('Incidents majeurs : rapport sous 48 heures')
            lignes = [['Incident', 'Détecté le', 'Rapport remis le', 'Délai', 'Verdict']]
            for i in majeurs:
                if i.get('_remis'):
                    h = (i['_remis'] - i['_detecte']).total_seconds() / 3600
                    lignes.append([neutre(i['titre']), i['_detecte'].strftime('%d/%m/%Y %H:%M'), i['_remis'].strftime('%d/%m/%Y %H:%M'), f'{fr(h, 1)} h', 'dans le délai' if h <= 48 else '**HORS DÉLAI**'])
                else:
                    lignes.append([neutre(i['titre']), i['_detecte'].strftime('%d/%m/%Y %H:%M'), '—', '—', '**NON REMIS**'])
            L.tableau(lignes, largeurs=(5, 3, 3, 2, 3.3), taille=9)

    L.h1('6. Actions correctives et préventives')
    if 'actions' not in donnees:
        R.vide()
    elif not donnees['actions']:
        L.p('Aucune action sur la période.', gras=True)
    else:
        L.tableau([['Type', 'Action', 'Réalisée le']] + [[neutre(x['type']), neutre(x['action']), neutre(x.get('date', ''))] for x in donnees['actions']], largeurs=(2.8, 11, 2.5))

    L.h1('7. Interventions sur les données')
    if 'interventions_donnees' not in donnees:
        R.vide("Imports, suppressions ou corrections faites directement sur les données : nature, date, nombre d'enregistrements, sauvegarde préalable.")
    elif not donnees['interventions_donnees']:
        L.p("Aucune intervention sur les données hors de l'usage normal de la plateforme.", gras=True)
    else:
        L.tableau([['Date', 'Nature', 'Enregistrements', 'Sauvegarde préalable']] + [
            [neutre(x['date']), neutre(x['nature']), neutre(x.get('enregistrements', '')), neutre(x.get('sauvegarde_prealable', ''))] for x in donnees['interventions_donnees']], largeurs=(2.3, 7.5, 2.7, 3.8), taille=9)

    L.h1('8. Versions et contenu')
    rubrique_versions(R, commits, deps, tete, a.branche, debut, arret if a.provisoire else fin - dt.timedelta(days=1), donnees.get('notes_de_version'))

    L.h1('9. Sauvegardes et tests de restauration')
    if not sauv:
        R.vide()
    else:
        L.tableau([
            ['Contrôle', 'Résultat'],
            ['Sauvegardes quotidiennes prévues / réussies', f'{sauv["planifiees"]} / {sauv["reussies"]}'],
            ['Échecs et reprises', neutre(sauv['echecs'])],
            ['Copie hors serveur', neutre(sauv['copie_hors_serveur']) if sauv.get('copie_hors_serveur') else A_RENSEIGNER],
            ['Preuve (journal des sauvegardes)', neutre(sauv['preuve']) if sauv.get('preuve') else A_RENSEIGNER],
            ['Test de restauration', f'{neutre(rt["date"])}, fichier {neutre(rt["fichier"])} : {neutre(rt["resultat"])}' if isinstance(rt, dict) else ('Non réalisé ce mois' if rt is False else A_RENSEIGNER)],
        ], largeurs=(6.5, 9.8))

    L.h1('10. Difficultés récurrentes des utilisateurs')
    if 'difficultes' not in donnees:
        R.vide()
    elif not donnees['difficultes']:
        L.p('Aucune difficulté récurrente relevée.', gras=True)
    else:
        L.tableau([['Difficulté', 'Fréquence', 'Réponse apportée']] + [[neutre(x['difficulte']), neutre(x.get('frequence', '')), neutre(x.get('reponse', ''))] for x in donnees['difficultes']], largeurs=(6.5, 2.8, 7))

    L.h1("11. Points en attente d'une décision du MINSANTE")
    if 'decisions' not in donnees:
        R.vide()
    elif not donnees['decisions']:
        L.p('Aucun point en attente.', gras=True)
    else:
        L.tableau([['Sujet', 'Décision attendue', 'Depuis le']] + [[neutre(x['sujet']), neutre(x['decision']), neutre(x.get('depuis', ''))] for x in donnees['decisions']], largeurs=(5, 8.5, 2.8))

    annexe_grille(R)
    glossaire(R)
    L.enregistrer(sortie)
    print('Écrit :', sortie)
    for x in c.avertissements:
        print('  À vérifier :', x)
    if manquantes:
        print('  Rubriques à renseigner :', ', '.join(manquantes))


# --------------------------------------------------------------------------- consolidé
def consolide(a):
    d1, d2 = valider_mois_arg(a.du, '--du'), valider_mois_arg(a.au, '--au')
    mois, (y, m) = [], d1
    while (y, m) <= d2:
        mois.append((y, m))
        y, m = (y + (m == 12), m % 12 + 1)
    if not mois or len(mois) > 12:
        fatal('Période consolidée invalide (1 à 12 mois, --du avant --au).')
    debut = dt.datetime(*mois[0], 1)
    y, m = mois[-1]
    fin = dt.datetime(y + (m == 12), m % 12 + 1, 1)
    arret = min(fin, dt.datetime.now().replace(microsecond=0)) if a.provisoire else fin
    if dt.datetime.now() < fin and not a.provisoire:
        fatal(f"La période n'est pas terminée (fin le {fin - dt.timedelta(days=1):%d/%m/%Y}). Ajouter --provisoire pour un bilan d'étape.")
    dossier = a.dossier or os.path.join(RACINE, 'docs', 'livrables')
    parmois, tickets_tous, c = {}, {}, Controle()
    ouverts_precedents = set()
    for (y, m) in mois:
        f = os.path.join(dossier, f'donnees-maintenance-{y}-{m:02d}.json')
        deb, fn = dt.datetime(y, m, 1), dt.datetime(y + (m == 12), m % 12 + 1, 1)
        if not os.path.exists(f):
            parmois[(y, m)] = None
            continue
        d = charger(f)
        sub = Controle()
        arret_m = min(fn, arret)
        valider(d, deb, fn, int((arret_m - deb).total_seconds() // 60), sub)
        c.erreurs += [f'{y}-{m:02d} : {x}' for x in sub.erreurs]
        c.avertissements += [f'{MOIS_FR[m - 1]} {y} : {x}' for x in sub.avertissements]
        parmois[(y, m)] = d
        ids_mois = set()
        for t in d.get('tickets') or []:
            if '_r' not in t or not t.get('id'):
                continue
            ids_mois.add(t['id'])
            ancien = tickets_tous.get(t['id'])
            if ancien and (ancien['_r'] != t['_r'] or ancien['_titre'] != t['_titre']):
                c.e(f'Ticket {t["id"]} : deux tickets différents portent cet identifiant (mois {y}-{m:02d} et précédent).')
            tickets_tous[t['id']] = t  # la version du mois le plus récent fait foi
        manquants = [i for i in ouverts_precedents if i not in ids_mois]
        if manquants:
            c.a(f'{MOIS_FR[m - 1]} {y} : ticket(s) ouvert(s) à la fin du mois précédent absent(s) de ce fichier : {", ".join(sorted(manquants))} (les reporter).')
        ouverts_precedents = {t['id'] for t in (d.get('tickets') or []) if t.get('_r') and t.get('_r') < fn and (t.get('_s') is None or t['_s'] >= fn)}
    if c.erreurs:
        fatal('Fichiers de données refusés :\n  - ' + '\n  - '.join(c.erreurs))
    an = analyser_tickets(list(tickets_tous.values()), debut, arret)
    commits, tete = journal_git(a.branche, debut, arret)
    renseignes = [d for d in parmois.values() if d]
    brouillon = a.provisoire or len(renseignes) < len(mois) or bool(c.avertissements)
    if a.strict and brouillon:
        fatal('--strict : bilan refusé.' + ''.join(f'\n  - {x}' for x in c.avertissements))
    sortie = a.sortie or os.path.join(RACINE, 'docs', 'livrables', f'D8-rapport-maintenance-consolide-{a.du}-{a.au}.docx')
    dossier_sortie(sortie)
    per = f'{MOIS_FR[d1[1] - 1]} {d1[0]} à {MOIS_FR[d2[1] - 1]} {d2[0]}'
    R = Rapport('Rapport consolidé de maintenance', f'Période de maintenance : {per}' + (f' (provisoire, arrêté au {arret:%d/%m/%Y})' if a.provisoire else ''),
                f'LMASC-D8-CONSOLIDE-{a.du}-{a.au}', f'{"Provisoire" if a.provisoire else "1.0"} — édité le {dt.date.today():%d/%m/%Y}',
                'Établi par SNT Partners — à valider avant transmission au MINSANTE et à CHAI', brouillon)
    L = R.L
    manquants_m = [f'{MOIS_FR[m - 1]} {y}' for (y, m), d in parmois.items() if d is None]
    if manquants_m:
        c.a('Pas de fichier de données pour : ' + ', '.join(manquants_m) + '. Les totaux ne les couvrent pas.')
    points_a_verifier(R, c.avertissements)
    tous = lambda cle: all(d is not None and cle in d for d in parmois.values())

    def minutes_de(y, m):
        deb, fn = dt.datetime(y, m, 1), dt.datetime(y + (m == 12), m % 12 + 1, 1)
        return int((min(fn, arret) - deb).total_seconds() // 60)

    base_t = subie_t = 0
    lignes_m = [['Mois', 'Disponibilité', 'Objectif', 'Incidents (majeurs)', 'Sauvegardes réussies/prévues', 'Restauration testée']]
    for (y, m), d in parmois.items():
        nom = f'{MOIS_FR[m - 1]} {y}'
        if not d:
            lignes_m.append([nom, A_RENSEIGNER, '', '', '', ''])
            continue
        disp = disponibilite(d['disponibilite'], minutes_de(y, m)) if 'disponibilite' in d else None
        if disp:
            base_t += disp['base']
            subie_t += disp['subie']
        inc, s = d.get('incidents'), d.get('sauvegardes')
        rt = s.get('restauration_testee') if s else None
        lignes_m.append([nom, f'{fr(disp["taux"])} %' if disp else A_RENSEIGNER, ('atteint' if disp['atteint'] else '**NON ATTEINT**') if disp else '',
                         f'{len(inc)} ({sum(1 for i in inc if i.get("majeur") is True)})' if inc is not None else A_RENSEIGNER,
                         f'{s["reussies"]}/{s["planifiees"]}' if s else A_RENSEIGNER,
                         neutre(rt['date']) if isinstance(rt, dict) else ('non' if rt is False else A_RENSEIGNER)])
    taux_global = math.floor((1 - subie_t / base_t) * 100000) / 1000 if base_t else None
    L.h1('1. Synthèse de la période')
    L.tableau([
        ['Indicateur', 'Valeur'],
        ['Mois couverts par des données', f'{len(renseignes)} sur {len(mois)}'],
        ['Disponibilité sur la période (mois renseignés)', f'{fr(taux_global)} % — objectif {fr(OBJECTIF * 100, 1)} % : {"atteint" if subie_t <= (1 - OBJECTIF) * base_t else "NON ATTEINT"}' if taux_global is not None else A_RENSEIGNER],
        ['Tickets reçus / résolus / en attente à la fin', f'{len(an["recus"])} / {len(an["resolus"])} / {len(an["ouverts"])}' if tickets_tous else A_RENSEIGNER],
        ['Tickets en dépassement de délai (POS-08, comptés une fois)', str(len({x['ticket']['id'] for x in an['depassements']})) if tickets_tous else A_RENSEIGNER],
        ['Modifications créées (évolutions / corrections)', f'{sum(1 for x in commits if classer(x[2])[0] == "feat")} / {sum(1 for x in commits if classer(x[2])[0] == "fix")}'],
    ], largeurs=(9.5, 6.8))
    L.h1('2. Mois par mois')
    L.tableau(lignes_m, largeurs=(3, 2.6, 2.4, 2.6, 3.2, 2.5), taille=9)
    L.h1('3. Tickets sur la période')
    rubrique_tickets(R, an, arret) if tickets_tous else R.vide()
    L.h1('4. Respect des délais (POS-08)')
    rubrique_delais(R, an) if tickets_tous else R.vide()

    def tout(titre, cle, colonnes, largeurs, ligne, vide_msg):
        L.h1(titre)
        lignes = [(f'{MOIS_FR[m - 1]} {y}', x) for (y, m), d in parmois.items() if d for x in (d.get(cle) or [])]
        if lignes:
            L.tableau([['Mois'] + colonnes] + [[mo] + ligne(x) for mo, x in lignes], largeurs=largeurs, taille=9)
        if tous(cle):
            if not lignes:
                L.p(vide_msg, gras=True)
        else:
            R.vide('Rubrique non renseignée pour : ' + ', '.join(f'{MOIS_FR[m - 1]} {y}' for (y, m), d in parmois.items() if d is None or cle not in d))

    tout('5. Incidents et causes racines', 'incidents', ['Incident', 'Cause racine', 'Majeur', 'Rapport sous 48 h'], (2.6, 4.6, 4.6, 1.5, 3),
         lambda i: [neutre(i['titre']), neutre(i.get('cause', '')), 'oui' if i.get('majeur') is True else 'non',
                    (('remis le ' + i['_remis'].strftime('%d/%m/%Y %H:%M')) if i.get('_remis') else '**NON REMIS**') if i.get('majeur') is True else '—'], 'Aucun incident sur la période.')
    tout('6. Actions correctives et préventives', 'actions', ['Type', 'Action', 'Réalisée le'], (2.6, 2.4, 8.6, 2.7),
         lambda x: [neutre(x['type']), neutre(x['action']), neutre(x.get('date', ''))], 'Aucune action sur la période.')
    tout('7. Interventions sur les données', 'interventions_donnees', ['Date', 'Nature', 'Enregistrements', 'Sauvegarde préalable'], (2.6, 2.2, 6, 2.5, 3),
         lambda x: [neutre(x['date']), neutre(x['nature']), neutre(x.get('enregistrements', '')), neutre(x.get('sauvegarde_prealable', ''))], 'Aucune intervention déclarée.')
    L.h1('8. Sauvegardes et restaurations')
    lg = [['Mois', 'Prévues / réussies', 'Échecs', 'Copie hors serveur', 'Test de restauration']]
    for (y, m), d in parmois.items():
        s = d.get('sauvegardes') if d else None
        rt = s.get('restauration_testee') if s else None
        lg.append([f'{MOIS_FR[m - 1]} {y}'] + ([f'{s["planifiees"]} / {s["reussies"]}', neutre(s['echecs']), neutre(s.get('copie_hors_serveur', A_RENSEIGNER)),
                                                  (f'{neutre(rt["date"])} : {neutre(rt["resultat"])}' if isinstance(rt, dict) else ('non réalisé' if rt is False else A_RENSEIGNER))] if s else [A_RENSEIGNER] * 4))
    L.tableau(lg, largeurs=(3, 3, 3, 3.4, 3.9), taille=9)
    L.h1('9. Versions et contenu')
    deps_tous = [x for d in parmois.values() if d for x in (d.get('_deploiements') or [])]
    rubrique_versions(R, commits, deps_tous or None, tete, a.branche, debut, arret if a.provisoire else fin - dt.timedelta(days=1), [n for d in parmois.values() if d for n in (d.get('notes_de_version') or [])] or None)
    L.h1('10. Difficultés récurrentes des utilisateurs')
    dif = [(f'{MOIS_FR[m - 1]} {y}', x) for (y, m), d in parmois.items() if d for x in (d.get('difficultes') or [])]
    if dif:
        L.tableau([['Mois', 'Difficulté', 'Fréquence', 'Réponse apportée']] + [[mo, neutre(x['difficulte']), neutre(x.get('frequence', '')), neutre(x.get('reponse', ''))] for mo, x in dif], largeurs=(2.6, 6, 2.5, 5.2), taille=9)
    elif tous('difficultes'):
        L.p('Aucune difficulté récurrente relevée.', gras=True)
    else:
        R.vide()
    L.h1("11. Points en attente d'une décision du MINSANTE")
    derniere = next(((k, d) for k, d in reversed(list(parmois.items())) if d), None)
    if derniere is None or 'decisions' not in derniere[1]:
        R.vide('Dernier mois renseigné : rubrique « decisions » absente.')
    elif not derniere[1]['decisions']:
        L.p(f'Aucun point en attente au dernier mois renseigné ({MOIS_FR[derniere[0][1] - 1]} {derniere[0][0]}).', gras=True)
    else:
        L.tableau([['Sujet', 'Décision attendue', 'Depuis le']] + [[neutre(x['sujet']), neutre(x['decision']), neutre(x.get('depuis', ''))] for x in derniere[1]['decisions']], largeurs=(5, 8.5, 2.8))
    annexe_grille(R)
    glossaire(R)
    L.enregistrer(sortie)
    print('Écrit :', sortie)
    for x in c.avertissements:
        print('  À vérifier :', x)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--mois')
    ap.add_argument('--du')
    ap.add_argument('--au')
    ap.add_argument('--donnees')
    ap.add_argument('--dossier')
    ap.add_argument('--branche', default='origin/dev')
    ap.add_argument('--provisoire', action='store_true')
    ap.add_argument('--strict', action='store_true')
    ap.add_argument('--sortie')
    a = ap.parse_args()
    if a.mois and (a.du or a.au):
        ap.error('--mois et --du/--au sont exclusifs')
    if a.mois:
        mensuel(a)
    elif a.du and a.au:
        consolide(a)
    else:
        ap.error('Indiquer --mois AAAA-MM ou --du AAAA-MM --au AAAA-MM')


if __name__ == '__main__':
    main()
