"""
Applique la réponse de la DOSTS au tableau « aires et districts à confirmer » (aires que ni le shapefile
ni la liste du Dr Wasnyo ne contenaient) au référentiel des districts et aires de santé.

  - chaque ligne dont « nom officiel » et « district » sont remplis : l'aire est ajoutée à ce district
    (le district est créé s'il n'existe pas) ; si elle y est déjà, seules sa commune et sa classification
    sont complétées ;
  - la commune n'est retenue que si la DOSTS en donne une seule : « Commune à préciser parmi : A, B » ne
    permet pas de choisir, la commune reste vide ;
  - une réponse qui colle deux aires (« A / B ») est ignorée : les deux aires existent déjà séparément ;
  - la classification (Rural / Semi-urbain / Urbain) n'est retenue que si elle est renseignée ;
  - feuille « Districts à confirmer » : un district confirmé et ses aires sont ajoutés.

Usage :  python tools/geo/appliquer-retour-dosts.py <tableau corrigé.xlsx> [--ecrire]
Sans --ecrire, rien n'est modifié : le rapport seul est affiché.
Idempotent. À lancer APRÈS tools/geo/appliquer-liste-dosts.py, puis `npm run seed:geo`.
Dépendance : pip install pandas openpyxl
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
ROMAINS = {'viii': '8', 'vii': '7', 'vi': '6', 'iv': '4', 'iii': '3', 'ii': '2', 'i': '1', 'v': '5'}
ALIAS_DISTRICTS = {'makary': 'makari'}  # écriture de la base ASC -> écriture du référentiel
ALIAS_COMMUNES = {'Makary': 'Makari'}
CLASSIFICATIONS = {'rural': 'RURAL', 'semi urbain': 'SEMI_URBAIN', 'urbain': 'URBAIN'}
ENTETE = ['type', 'nom', 'codeSource', 'parentCodeSource', 'validiteDebut', 'commune', 'classification']


def ascii_bas(texte):
    return unicodedata.normalize('NFD', texte or '').encode('ascii', 'ignore').decode().lower()


def propre(texte):
    return ' '.join(str(texte if isinstance(texte, str) else '').split())


def cle(texte):
    s = re.sub(r'\([^)]*\)', ' ', ascii_bas(texte))
    s = re.sub(r'[^a-z0-9]+', ' ', s).strip()
    s = re.sub(r'\b(district|ds|aire|as)( de sante)?\b', ' ', s).strip()
    s = re.sub(r'\b(viii|vii|vi|iv|iii|ii|i|v)$', lambda m: ROMAINS[m.group(1)], s)
    s = s.replace(' ', '')
    return ALIAS_DISTRICTS.get(s, s)


def code(texte):
    s = unicodedata.normalize('NFKD', texte).encode('ascii', 'ignore').decode().upper()
    return re.sub(r'[^A-Z0-9]+', '-', s).strip('-')


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    ecrire = '--ecrire' in sys.argv
    if len(args) != 1:
        sys.exit(__doc__)
    classeur = pd.ExcelFile(args[0])
    aires_feuille = classeur.parse('Aires à confirmer', dtype=str)
    districts_feuille = classeur.parse('Districts à confirmer', dtype=str)

    regions = {}
    for r in csv.DictReader(open(CSV_LOCALITES, encoding='utf-8')):
        if r['type'] == 'REGION':
            regions[cle(r['nom'])] = r['codeSource']
    lignes = list(csv.DictReader(open(CSV_AIRES, encoding='utf-8')))
    districts = {r['codeSource']: dict(r) for r in lignes if r['type'] == 'DISTRICT'}
    aires = {r['codeSource']: dict(r) for r in lignes if r['type'] == 'AIRE_DE_SANTE'}
    par_district = {(d['parentCodeSource'], cle(d['nom'])): c for c, d in districts.items()}
    par_aire = {(a['parentCodeSource'], cle(a['nom'])): c for c, a in aires.items()}
    avant = (len(districts), len(aires))
    rapport = collections.defaultdict(list)

    def code_region(nom):
        k = cle(ascii_bas(propre(nom)).replace('north west', 'nord ouest').replace('south west', 'sud ouest'))
        return regions[k]

    def district(reg, nom):
        nom = propre(nom)
        k = cle(nom)
        c = par_district.get((reg, k))
        if c:
            return c
        c = f'DS-{code(nom)}'
        districts[c] = {'type': 'DISTRICT', 'nom': nom, 'codeSource': c, 'parentCodeSource': reg, 'validiteDebut': '', 'commune': '', 'classification': ''}
        par_district[(reg, k)] = c
        rapport['districts ajoutés'].append(nom)
        return c

    def poser(d, nom, commune, classification, source):
        nom = propre(nom)
        c = par_aire.get((d, cle(nom)))
        if not c:
            c = f'{d}-{code(nom)}'
            aires[c] = {'type': 'AIRE_DE_SANTE', 'nom': nom, 'codeSource': c, 'parentCodeSource': d, 'validiteDebut': '', 'commune': '', 'classification': ''}
            par_aire[(d, cle(nom))] = c
            rapport['aires ajoutées'].append(f"{nom} ({districts[d]['nom']})")
        else:
            rapport['aires déjà au référentiel'].append(f"{nom} ({districts[d]['nom']})")
        if commune and not aires[c]['commune']:
            aires[c]['commune'] = commune
        if classification and not aires[c]['classification']:
            aires[c]['classification'] = classification
        return c

    for r in aires_feuille.itertuples(index=False):
        region, nom, reponse_district, commune, classe, obs = r[0], r[9], r[10], r[11], r[12], r[13]
        nom, reponse_district = propre(nom), propre(reponse_district)
        if not nom or not reponse_district:
            rapport['lignes sans réponse'].append(f'{propre(r[2])} / {propre(r[3])} ({r[4]} agents)')
            continue
        commune = ALIAS_COMMUNES.get(propre(commune), propre(commune))
        if ' / ' in nom:
            rapport['aires collées, à traiter séparément (ignorées)'].append(f'{nom} ({reponse_district})')
            continue
        if 'à préciser' in propre(obs).lower():
            commune = ''  # plusieurs communes possibles : on ne choisit pas
        classe = CLASSIFICATIONS.get(ascii_bas(propre(classe)).replace('-', ' '), '')
        poser(district(code_region(region), reponse_district), nom, commune, classe, 'aires')

    for r in districts_feuille.itertuples(index=False):
        region, reponse, liste = r[0], propre(r[3]), propre(r[4])
        if not reponse.lower().startswith('oui'):
            rapport['districts non confirmés'].append(propre(r[1]))
            continue
        d = district(code_region(region), propre(r[1]))
        for nom in [x for x in re.split(r'\s*,\s*', liste) if x]:
            poser(d, nom, '', '', 'districts')

    print(f'Avant : {avant[0]} districts, {avant[1]} aires | Après : {len(districts)} districts, {len(aires)} aires')
    print(f'Commune renseignée : {sum(1 for a in aires.values() if a["commune"])} aires | classification : {sum(1 for a in aires.values() if a["classification"])} aires')
    for titre, valeurs in rapport.items():
        print(f'\n{titre} : {len(valeurs)}')
        for v in valeurs[:10]:
            print('   ', v)
    if not ecrire:
        print('\n(simulation : relancer avec --ecrire pour modifier le fichier)')
        return
    with open(CSV_AIRES, 'w', encoding='utf-8', newline='') as f:
        w = csv.DictWriter(f, fieldnames=ENTETE, lineterminator='\n')
        w.writeheader()
        for d in districts.values():
            w.writerow({k: d.get(k, '') for k in ENTETE})
        for a in aires.values():
            w.writerow({k: a.get(k, '') for k in ENTETE})
    print(f'\nÉcrit : {CSV_AIRES}')


if __name__ == '__main__':
    main()
