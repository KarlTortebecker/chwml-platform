"""
Applique la « Classification des aires de santé » du Dr Wasnyo (DOSTS) au
référentiel des districts et aires de santé.

  - ses corrections (feuille « Corrections apportées ») : aires renommées ou
    changées de district, appliquées aux entités du shapefile AIRE_SANTE_2024
    **sans changer leur code** (le code est la clé de rapprochement avec les
    couches du SIG-ASC et avec la MFL) ;
  - ses aires et districts absents du shapefile : ajoutés ;
  - sa commune et sa classification (Rural / Semi-urbain / Urbain) : portées par
    chaque aire (colonnes `commune` et `classification`).

Usage :  python tools/geo/appliquer-liste-dosts.py <Classification des aires de santé.xlsx> [--ecrire]
Sans --ecrire, rien n'est modifié : le rapport seul est affiché.
Dépendance : pip install pandas openpyxl

Idempotent : rejouer le script sur le fichier déjà corrigé ne change rien. À
lancer APRÈS tools/geo/convertir-aires-sante.py, qui régénère le fichier depuis
le shapefile et écrase ces apports. Puis `npm run seed:geo` (les entités sont
rapprochées par code : renommage, déplacement et nouvelles colonnes s'appliquent).
"""
import collections
import csv
import os
import re
import sys
import unicodedata

import pandas as pd

RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
CSV_AIRES = os.path.join(RACINE, 'backend', 'src', 'database', 'data', 'districts-aires-sante.csv')
CSV_LOCALITES = os.path.join(RACINE, 'backend', 'src', 'database', 'data', 'localites-cameroun.csv')

# Orthographes de la liste de la DOSTS qui désignent un district déjà connu.
ALIAS_DISTRICTS = {'eyumodjock': 'eyumojock', 'nkolafamaba': 'nkolafamba'}
# Écriture retenue quand la liste en propose plusieurs pour un même district.
ECRITURES_RETENUES = {'nkolafamba': 'Nkolafamba'}
ALIAS_REGIONS = {'north west': 'nord ouest', 'south west': 'sud ouest'}
ROMAINS = {'viii': '8', 'vii': '7', 'vi': '6', 'iv': '4', 'iii': '3', 'ii': '2', 'i': '1', 'v': '5'}
CLASSIFICATIONS = {'rural': 'RURAL', 'semi urbain': 'SEMI_URBAIN', 'urbain': 'URBAIN'}


def ascii_bas(texte):
    return unicodedata.normalize('NFD', texte or '').encode('ascii', 'ignore').decode().lower()


def propre(texte):
    return ' '.join(str(texte or '').split())


def cle(texte, district=False):
    s = re.sub(r'\([^)]*\)', ' ', ascii_bas(texte))
    s = re.sub(r'[^a-z0-9]+', ' ', s).strip()
    s = re.sub(r'\b(district|ds|aire|as)( de sante)?\b', ' ', s).strip()
    s = re.sub(r'\b(viii|vii|vi|iv|iii|ii|i|v)$', lambda m: ROMAINS[m.group(1)], s)
    s = s.replace(' ', '')
    return ALIAS_DISTRICTS.get(s, s) if district else s


def code(texte):
    s = unicodedata.normalize('NFKD', texte).encode('ascii', 'ignore').decode().upper()
    return re.sub(r'[^A-Z0-9]+', '-', s).strip('-')


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    ecrire = '--ecrire' in sys.argv
    if len(args) != 1:
        sys.exit(__doc__)
    classeur = pd.ExcelFile(args[0])
    liste = classeur.parse('Classification', dtype=str).fillna('')
    corrections = classeur.parse('Corrections apportées', dtype=str).fillna('')

    regions = {}
    for r in csv.DictReader(open(CSV_LOCALITES, encoding='utf-8')):
        if r['type'] == 'REGION':
            regions[cle(r['nom'])] = r['codeSource']

    def code_region(nom):
        k = cle(nom)
        return regions[cle(ALIAS_REGIONS.get(ascii_bas(propre(nom)), nom))] if k not in regions else regions[k]

    lignes = list(csv.DictReader(open(CSV_AIRES, encoding='utf-8')))
    districts = {r['codeSource']: dict(r) for r in lignes if r['type'] == 'DISTRICT'}
    aires = {r['codeSource']: dict(r) for r in lignes if r['type'] == 'AIRE_DE_SANTE'}
    for e in list(districts.values()) + list(aires.values()):
        e.setdefault('commune', '')
        e.setdefault('classification', '')
    avant = (len(districts), len(aires))

    par_district = {(d['parentCodeSource'], cle(d['nom'], True)): c for c, d in districts.items()}
    par_aire = {(a['parentCodeSource'], cle(a['nom'])): c for c, a in aires.items()}
    # Écriture retenue pour un district nouveau : la plus fréquente dans la liste, à égalité celle qui porte des accents.
    frequence = collections.Counter()
    for r in liste.itertuples(index=False):
        frequence[(code_region(r[0]), cle(r[2], True), propre(r[2]))] += 1

    def ecriture(reg, k, repli):
        if k in ECRITURES_RETENUES:
            return ECRITURES_RETENUES[k]
        c = [(n, nom) for (rg, kk, nom), n in frequence.items() if rg == reg and kk == k]
        return max(c, key=lambda x: (x[0], len(x[1].encode()) - len(x[1])))[1] if c else repli

    rapport = collections.defaultdict(list)

    def district(reg, nom):
        k = cle(nom, True)
        c = par_district.get((reg, k))
        if c:
            return c
        nouveau = ecriture(reg, k, propre(nom))
        c = f'DS-{code(nouveau)}'
        districts[c] = {'type': 'DISTRICT', 'nom': nouveau, 'codeSource': c, 'parentCodeSource': reg, 'validiteDebut': '', 'commune': '', 'classification': ''}
        par_district[(reg, k)] = c
        rapport['districts ajoutés'].append(nouveau)
        return c

    # 1) corrections
    for r in corrections.itertuples(index=False):
        reg = code_region(r[0])
        if par_aire.get((district(reg, r[6]), cle(propre(r[4])))):  # déjà appliquée (rejeu du script)
            rapport['corrections déjà appliquées'].append(f'{r[3]} ({r[5]})')
            continue
        ancien_district = par_district.get((reg, cle(r[5], True)))
        c = par_aire.get((ancien_district, cle(r[3]))) if ancien_district else None
        if not c:  # district d'origine mal écrit : même nom d'aire, seul dans la région
            cand = [k for (p, n), k in par_aire.items() if n == cle(r[3]) and districts[aires[k]['parentCodeSource']]['parentCodeSource'] == reg]
            c = cand[0] if len(cand) == 1 else None
        nouveau_nom, nouveau_district = propre(r[4]), district(reg, r[6])
        if not c:
            c2 = par_aire.get((nouveau_district, cle(nouveau_nom)))
            rapport['corrections déjà appliquées' if c2 else 'corrections introuvables'].append(f'{r[3]} ({r[5]})')
            continue
        a = aires[c]
        del par_aire[(a['parentCodeSource'], cle(a['nom']))]
        if (a['nom'], a['parentCodeSource']) != (nouveau_nom, nouveau_district):
            rapport['aires renommées ou déplacées'].append(f"{a['nom']} → {nouveau_nom} ({nouveau_district})")
        a['nom'], a['parentCodeSource'] = nouveau_nom, nouveau_district
        par_aire[(nouveau_district, cle(nouveau_nom))] = c

    # 2) liste : commune, classification, aires nouvelles
    vus = set()
    en_attente = []

    def noter(c, r):
        aires[c]['commune'] = propre(r[3])
        aires[c]['classification'] = CLASSIFICATIONS.get(ascii_bas(propre(r[5])).replace('-', ' '), '')
        vus.add(c)

    # première passe : l'aire est déjà dans le bon district
    for r in liste.itertuples(index=False):
        d = district(code_region(r[0]), r[2])
        c = par_aire.get((d, cle(propre(r[4]))))
        if c and c not in vus:
            noter(c, r)
        else:
            en_attente.append((r, d))
    # seconde passe : l'aire n'est pas dans ce district. Si une aire de même nom, seule de sa région et non encore
    # reconnue, existe ailleurs, la liste l'a déplacée (même code, autre district) ; sinon c'est une aire nouvelle.
    for r, d in en_attente:
        reg, nom = code_region(r[0]), propre(r[4])
        cand = [k for (p, n), k in par_aire.items() if n == cle(nom) and districts[p]['parentCodeSource'] == reg and k not in vus]
        if len(cand) == 1:
            c = cand[0]
            a = aires[c]
            rapport['aires déplacées d\'après la liste'].append(f"{a['nom']} : {districts[a['parentCodeSource']]['nom']} → {districts[d]['nom']}")
            del par_aire[(a['parentCodeSource'], cle(a['nom']))]
            a['nom'], a['parentCodeSource'] = nom, d
            par_aire[(d, cle(nom))] = c
        else:
            c = f'{d}-{code(nom)}'
            aires[c] = {'type': 'AIRE_DE_SANTE', 'nom': nom, 'codeSource': c, 'parentCodeSource': d, 'validiteDebut': '', 'commune': '', 'classification': ''}
            par_aire[(d, cle(nom))] = c
            rapport['aires ajoutées'].append(f"{nom} ({districts[d]['nom']})")
        noter(c, r)
    rapport['aires du shapefile absentes de la liste'] = [f"{aires[c]['nom']} ({districts[aires[c]['parentCodeSource']]['nom']})" for c in aires if c not in vus]

    print(f'Avant : {avant[0]} districts, {avant[1]} aires | Après : {len(districts)} districts, {len(aires)} aires')
    print(f'Classification renseignée : {sum(1 for a in aires.values() if a["classification"])} aires | commune : {sum(1 for a in aires.values() if a["commune"])} aires')
    for titre, valeurs in rapport.items():
        print(f'\n{titre} : {len(valeurs)}')
        for v in valeurs[:12]:
            print('   ', v)
    if not ecrire:
        print('\n(simulation : relancer avec --ecrire pour modifier le fichier)')
        return
    entete = ['type', 'nom', 'codeSource', 'parentCodeSource', 'validiteDebut', 'commune', 'classification']
    with open(CSV_AIRES, 'w', encoding='utf-8', newline='') as f:
        w = csv.DictWriter(f, fieldnames=entete, lineterminator='\n')
        w.writeheader()
        for d in districts.values():
            w.writerow({k: d.get(k, '') for k in entete})
        for a in aires.values():
            w.writerow({k: a.get(k, '') for k in entete})
    print(f'\nÉcrit : {CSV_AIRES}')


if __name__ == '__main__':
    main()
