"""
Estime la classification (Rural / Urbain) des aires de santé que ni la liste du Dr Wasnyo ni la DOSTS n'ont classées.

Ce n'est PAS une donnée de la DOSTS : c'est une estimation à lui faire valider. Règles, par ordre :
  1. le nom dit la classe (« Urbain », « Urban », « Ville » → Urbain ; « Rural » → Rural) ;
  2. une aire numérotée (« Pagui 2 ») reprend la classe de l'aire de même nom de base du même district ;
  3. les lieux dont la nature urbaine est connue (chefs-lieux, quartiers de villes) → Urbain ;
  4. sinon la classe majoritaire des aires déjà classées du district (Urbain si au moins 75 % d'entre elles le sont),
     Rural si le district n'a aucune aire classée.
Chaque estimation porte une fiabilité : haute (règles 1 et 2, district homogène), moyenne (règle 3), faible (district
mixte, où la classe majoritaire ne dit rien d'une aire en particulier).

Usage :  python tools/geo/estimer-classification.py <fichier de sortie.xlsx> [--ecrire]
Sans --ecrire, seul le rapport est affiché. Idempotent : ne touche que les aires sans classification.
Dépendance : pip install openpyxl
"""
import collections
import csv
import os
import re
import sys
import unicodedata

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
DONNEES = os.path.join(RACINE, 'backend', 'src', 'database', 'data')
CSV_AIRES = os.path.join(DONNEES, 'districts-aires-sante.csv')
CSV_LOCALITES = os.path.join(DONNEES, 'localites-cameroun.csv')
ENTETE = ['type', 'nom', 'codeSource', 'parentCodeSource', 'validiteDebut', 'commune', 'classification']
LIBELLES = {'RURAL': 'Rural', 'SEMI_URBAIN': 'Semi-urbain', 'URBAIN': 'Urbain'}

# Lieux urbains connus (district, aire) : chefs-lieux et quartiers de villes, hors règles du nom ou du district.
URBAINS_CONNUS = {
    ('Banyo', 'Banyo 1 Fada'), ('Banyo', 'Banyo 2 Tiket'),
    ('Meiganga', 'Quartier Haoussa'), ('Tibati', 'Quartier Yoko'),
    ('Ngaoundal', 'Ngaoundal Islamique'),
    ('Abong Mbang', 'Abong Mbang Centre'),
    ('Bamenda', 'Njimafor'), ('Bamenda 3', 'Lower Bayelle'), ('Bamenda 3', 'St Paul'), ('Bamenda 3', 'Menteh'),
    ('Ebolowa', 'New Bell'), ('Ebolowa', 'Mvam Essakoe'), ('Ebolowa', 'Essinguili'), ('Ebolowa', 'Nkoekouk'),
    ('Lagdo', 'Lagdo'), ('Yagoua', 'Yagoua 2'), ('Yagoua', 'Yagoua 3'),
}


def ascii_bas(texte):
    return unicodedata.normalize('NFD', texte or '').encode('ascii', 'ignore').decode().lower()


def base(nom):
    return re.sub(r'\s*\d+$', '', ascii_bas(nom).strip()).strip()


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    ecrire = '--ecrire' in sys.argv
    if len(args) != 1:
        sys.exit(__doc__)
    regions = {r['codeSource']: r['nom'] for r in csv.DictReader(open(CSV_LOCALITES, encoding='utf-8')) if r['type'] == 'REGION'}
    lignes = list(csv.DictReader(open(CSV_AIRES, encoding='utf-8')))
    districts = {r['codeSource']: r for r in lignes if r['type'] == 'DISTRICT'}
    par_district = collections.defaultdict(list)
    for r in lignes:
        if r['type'] == 'AIRE_DE_SANTE':
            par_district[r['parentCodeSource']].append(r)

    estimees = []
    for code, aires in par_district.items():
        d = districts[code]
        classees = collections.Counter(a['classification'] for a in aires if a['classification'])
        total = sum(classees.values())
        urbain_majoritaire = total > 0 and classees['URBAIN'] / total >= 0.75
        homogene = total >= 3 and len(classees) == 1
        for a in aires:
            if a['classification']:
                continue
            nom = ascii_bas(a['nom'])
            parent = next((x for x in aires if x['classification'] and x is not a and base(x['nom']) == base(a['nom']) and base(a['nom']) != nom), None)
            if re.search(r'\b(urbain|urban|ville)\b', nom):
                classe, raison, fiabilite = 'URBAIN', 'le nom l’indique', 'haute'
            elif re.search(r'\brural\b', nom):
                classe, raison, fiabilite = 'RURAL', 'le nom l’indique', 'haute'
            elif parent:
                classe, raison, fiabilite = parent['classification'], f'même base que « {parent["nom"]} »', 'haute'
            elif (d['nom'], a['nom']) in URBAINS_CONNUS:
                classe, raison, fiabilite = 'URBAIN', 'lieu urbain connu (chef-lieu ou quartier de ville)', 'moyenne'
            elif urbain_majoritaire:
                classe, raison = 'URBAIN', f'district à dominante urbaine ({classees["URBAIN"]}/{total} aires)'
                fiabilite = 'moyenne' if homogene else 'faible'
            elif total == 0:
                classe, raison, fiabilite = 'RURAL', 'district sans aire classée', 'faible'
            else:
                classe = 'RURAL'
                raison = f'district à dominante rurale ({classees["RURAL"]}/{total} aires)'
                fiabilite = 'moyenne' if homogene else 'faible'
            a['classification'] = classe
            estimees.append((regions[d['parentCodeSource']], d['nom'], a['nom'], a.get('commune', ''), LIBELLES[classe], raison, fiabilite))

    print(f'{len(estimees)} aires estimées :', dict(collections.Counter(e[4] for e in estimees)), '| fiabilité :', dict(collections.Counter(e[6] for e in estimees)))
    if not ecrire:
        print('(simulation : relancer avec --ecrire pour modifier le référentiel et écrire le fichier)')
        return
    with open(CSV_AIRES, 'w', encoding='utf-8', newline='') as f:
        w = csv.DictWriter(f, fieldnames=ENTETE, lineterminator='\n')
        w.writeheader()
        for r in lignes:
            w.writerow({k: r.get(k, '') for k in ENTETE})

    wb = Workbook()
    ws = wb.active
    ws.title = 'Classification estimée'
    ws.append(['Région', 'District', 'Aire de santé', 'Commune', 'Classification estimée', 'Raison', 'Fiabilité', 'Réponse DOSTS (Rural / Semi-urbain / Urbain)'])
    for e in sorted(estimees, key=lambda e: ({'faible': 0, 'moyenne': 1, 'haute': 2}[e[6]], e[0], e[1], e[2])):
        ws.append(list(e) + [''])
    vert = PatternFill('solid', fgColor='2A7B41')
    jaune = PatternFill('solid', fgColor='FFF2CC')
    for c in ws[1]:
        c.font = Font(name='Arial', bold=True, color='FFFFFF')
        c.fill = vert
        c.alignment = Alignment(wrap_text=True, vertical='center')
    for row in ws.iter_rows(min_row=2):
        for c in row:
            c.font = Font(name='Arial', size=10)
        row[7].fill = jaune
    for i, largeur in enumerate([16, 20, 28, 18, 14, 48, 11, 24], 1):
        ws.column_dimensions[get_column_letter(i)].width = largeur
    ws.freeze_panes = 'D2'
    ws.auto_filter.ref = f'A1:H{len(estimees) + 1}'
    wb.save(args[0])
    print('Écrit :', args[0])


if __name__ == '__main__':
    main()
