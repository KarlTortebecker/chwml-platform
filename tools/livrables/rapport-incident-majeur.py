"""Génère le rapport d'incident majeur, à remettre sous 48 heures (livrable D8, hors du cycle mensuel).

Usage :  python tools/livrables/rapport-incident-majeur.py --donnees incident.json [--sortie fichier.docx]
Modèle : docs/livrables/modele-incident-majeur.json (le générateur refuse un fichier qui contient encore « EXEMPLE »).
Dates : AAAA-MM-JJTHH:MM, heure du Cameroun (UTC+1).
Le document porte sa date d'édition : c'est la date de remise quand il est envoyé le jour même. Si « remis_le » est
renseigné (rapport envoyé plus tôt), il est contrôlé (après la détection, pas dans le futur).
Dépendance : pip install python-docx
"""
import argparse
import datetime as dt
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(__file__))
from _docx import Livrable  # noqa: E402

RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
FUSEAU = dt.timezone(dt.timedelta(hours=1))
CONTROLES = re.compile('[\x00-\x08\x0b\x0c\x0e-\x1f]')
DEFINITION = ('Incident majeur (définition proposée, à arrêter avec le MINSANTE) : service indisponible quatre heures consécutives ou plus, '
              'ou perte, altération ou exposition de données personnelles.')


def fatal(m):
    sys.exit(m)


def neutre(x):
    return CONTROLES.sub('', str(x)).replace('**', '').replace('`', "'")


def nettoyer(x):
    if isinstance(x, str):
        return CONTROLES.sub('', x)
    if isinstance(x, dict):
        return {k: nettoyer(v) for k, v in x.items()}
    if isinstance(x, list):
        return [nettoyer(v) for v in x]
    return x


def date(valeur, chemin, erreurs, obligatoire=True):
    if valeur in (None, ''):
        if obligatoire:
            erreurs.append(f'{chemin} : obligatoire')
        return None
    if not isinstance(valeur, str):
        erreurs.append(f'{chemin} : date illisible')
        return None
    v = re.sub(r'^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})', r'\1T\2', valeur.strip())
    if not re.search(r'T\d{2}:\d{2}', v):
        erreurs.append(f'{chemin} : heure obligatoire (AAAA-MM-JJTHH:MM), reçu « {valeur} »')
        return None
    try:
        d = dt.datetime.fromisoformat(v)
    except ValueError:
        erreurs.append(f'{chemin} : date illisible « {valeur} » (AAAA-MM-JJTHH:MM)')
        return None
    return d.astimezone(FUSEAU).replace(tzinfo=None) if d.tzinfo else d


def contient_exemple(x):
    if isinstance(x, str):
        return 'EXEMPLE' in x.upper() or 'AAAA-MM-JJ' in x
    if isinstance(x, dict):
        return any(contient_exemple(v) for v in x.values())
    if isinstance(x, list):
        return any(contient_exemple(v) for v in x)
    return False


def duree(a, b):
    m = int((b - a).total_seconds() // 60)
    return f'{m // 60} h {m % 60:02d} min'


def texte(d, cle, e, obligatoire):
    v = d.get(cle)
    if v in (None, ''):
        if obligatoire:
            e.append(f'{cle} : obligatoire')
        return None
    if isinstance(v, bool) or not isinstance(v, (str, int, float)):
        e.append(f'{cle} : un texte est attendu')
        return None
    return str(v)


def liste_de_textes(d, cle, e):
    v = d.get(cle)
    if v in (None, ''):
        return []
    if isinstance(v, str):
        return [v]
    if not isinstance(v, list) or any(not isinstance(x, str) for x in v):
        e.append(f'{cle} : une liste de textes est attendue')
        return []
    return v


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--donnees', required=True)
    ap.add_argument('--sortie')
    a = ap.parse_args()
    try:
        with open(a.donnees, encoding='utf-8-sig') as f:
            d = json.loads(f.read(), parse_constant=lambda c: (_ for _ in ()).throw(ValueError(f'valeur {c} interdite')))
    except OSError as ex:
        fatal(f'Fichier illisible : {a.donnees} ({ex.strerror})')
    except ValueError as ex:
        fatal(f'{a.donnees} : JSON invalide ({ex}).')
    if not isinstance(d, dict):
        fatal(f'{a.donnees} : un objet JSON (entre accolades) est attendu.')
    d = nettoyer(d)
    e = []
    if contient_exemple(d):
        e.append('Le fichier contient encore des valeurs du modèle (« EXEMPLE » ou « AAAA-MM-JJ ») : les remplacer, ou supprimer la ligne si elle ne s\'applique pas.')
    titre, impact, cause = texte(d, 'titre', e, True), texte(d, 'impact', e, True), texte(d, 'cause_racine', e, True)
    suite, utilisateurs, donnees_c = texte(d, 'suite', e, False), texte(d, 'utilisateurs_touches', e, False), texte(d, 'donnees_concernees', e, False)
    debut, detecte = date(d.get('debut_le'), 'debut_le', e), date(d.get('detecte_le'), 'detecte_le', e)
    retabli, remis = date(d.get('retabli_le'), 'retabli_le', e, False), date(d.get('remis_le'), 'remis_le', e, False)
    maintenant = dt.datetime.now().replace(microsecond=0)
    chrono = d.get('chronologie')
    if not isinstance(chrono, list) or not chrono:
        e.append('chronologie : au moins un événement horodaté {heure, evenement}')
        chrono = []
    lignes = []
    for i, c in enumerate(chrono):
        if not isinstance(c, dict):
            e.append(f'chronologie[{i}] : un objet {{heure, evenement}} est attendu')
            continue
        h, ev = date(c.get('heure'), f'chronologie[{i}].heure', e), texte(c, 'evenement', e, True)
        if h and ev:
            lignes.append((h, ev))
    immediates, correctives = liste_de_textes(d, 'actions_immediates', e), liste_de_textes(d, 'actions_correctives', e)
    for nom, v in (('debut_le', debut), ('detecte_le', detecte), ('retabli_le', retabli), ('remis_le', remis)):
        if v and v > maintenant + dt.timedelta(minutes=5):
            e.append(f'{nom} : date dans le futur')
    if debut and detecte and detecte < debut:
        e.append('detecte_le antérieur à debut_le')
    if retabli and detecte and retabli < detecte:
        e.append('retabli_le antérieur à detecte_le')
    if remis and detecte and remis < detecte:
        e.append('remis_le antérieur à detecte_le')
    if e:
        fatal('Fichier refusé :\n  - ' + '\n  - '.join(e))
    avert = []
    if debut and retabli and (retabli - debut) < dt.timedelta(hours=4):
        avert.append(f"durée d'indisponibilité de {duree(debut, retabli)} : moins de 4 heures, vérifier que l'incident relève bien de la définition de l'incident majeur (ou d'une perte de données)")
    if any(h < debut or (retabli and h > retabli + dt.timedelta(days=2)) for h, _ in lignes):
        avert.append("des événements de la chronologie sortent de la période de l'incident")

    remise = remis or maintenant  # le document se remet le jour de son édition, sauf date de remise antérieure saisie
    delai = (remise - detecte).total_seconds() / 3600
    sortie = a.sortie or os.path.join(RACINE, 'docs', 'livrables', f'D8-incident-majeur-{detecte:%Y-%m-%d_%H%M}.docx')
    try:
        os.makedirs(os.path.dirname(os.path.abspath(sortie)), exist_ok=True)
    except OSError as ex:
        fatal(f'Dossier de sortie impossible : {sortie} ({ex.strerror})')

    L = Livrable("Rapport d'incident majeur", neutre(titre), f'LMASC-D8-INC-{detecte:%Y%m%d-%H%M}',
                 f'Édité le {maintenant:%d/%m/%Y à %H:%M}', "À remettre au MINSANTE et à CHAI sous 48 heures après la détection")
    L.h1('1. Résumé')
    L.tableau([
        ['Élément', 'Valeur'],
        ["Début de l'incident", debut.strftime('%d/%m/%Y %H:%M')],
        ['Détecté le', detecte.strftime('%d/%m/%Y %H:%M')],
        ['Service rétabli le', retabli.strftime('%d/%m/%Y %H:%M') if retabli else '**Pas encore rétabli**'],
        ["Durée d'indisponibilité", duree(debut, retabli) if retabli else 'en cours'],
        ['Rapport remis le', remise.strftime('%d/%m/%Y %H:%M') + ('' if remis else " (date d'édition du présent document)")],
        ['Délai entre la détection et la remise (limite 48 h)', f'{delai:.1f} h : '.replace('.', ',') + ('dans le délai' if delai <= 48 else '**HORS DÉLAI**')],
    ], largeurs=(7, 9.3))
    L.p(DEFINITION, italique=True)
    if avert:
        L.encadre('Points à vérifier.', ' '.join(f'({i}) {x}' for i, x in enumerate(avert, 1)), couleur='FDECEC')
    L.h1('2. Impact')
    L.p(neutre(impact))
    for v, t in ((utilisateurs, 'Utilisateurs touchés'), (donnees_c, 'Données concernées')):
        if v:
            L.p(f'**{t} :** {neutre(v)}')
    L.h1('3. Chronologie')
    L.tableau([['Date et heure', 'Événement']] + [[h.strftime('%d/%m/%Y %H:%M'), neutre(ev)] for h, ev in sorted(lignes)], largeurs=(4, 12.3))
    L.h1('4. Cause racine')
    L.p(neutre(cause))
    for lst, titre_s in ((immediates, '5. Actions immédiates'), (correctives, '6. Actions correctives et préventives')):
        L.h1(titre_s)
        if lst:
            L.puces([neutre(x) for x in lst])
        else:
            L.encadre('À renseigner.', 'Rubrique à compléter.')
    L.h1('7. Suite et décisions attendues')
    L.p(neutre(suite) if suite else 'Aucune décision attendue.')
    L.enregistrer(sortie)
    print('Écrit :', sortie)
    for x in avert:
        print('  À vérifier :', x)


if __name__ == '__main__':
    main()
