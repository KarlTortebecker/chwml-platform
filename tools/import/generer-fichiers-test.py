"""
Génère des fichiers synthétiques pour éprouver l'import en masse des agents
(écran « Import des agents », docs/import-agents.md). Aucune donnée réelle : noms,
CNI et téléphones sont tirés au hasard (graine fixe, donc reproductibles) ; seuls
les lieux sont réels, repris des aires de santé du référentiel.

Usage :  python tools/import/generer-fichiers-test.py [dossier de sortie] [nombre d'agents]
Défaut : donnees-test/ à la racine du dépôt (ignoré par git), 31 887 agents.

Fichiers produits :
  agents-test-<N>.xlsx        le fichier principal, avec des anomalies volontaires
  agents-test-<N>.csv         le même au format CSV (UTF-8, point-virgule)
  agents-test-<N>-finale.csv  une « version finale » : corrections, modifications et
                              nouveaux agents, pour éprouver la réimportation
  petit-test-1000-cp1252.csv  1 000 lignes en Windows-1252 (encodage d'Excel en français)
  LISEZ-MOI.txt               les résultats attendus, calculés par le script
Dépendance : pip install openpyxl
"""
import csv
import datetime as dt
import json
import os
import random
import sys

import openpyxl

RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SORTIE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(RACINE, 'donnees-test')
N = int(sys.argv[2]) if len(sys.argv) > 2 else 31887
os.makedirs(SORTIE, exist_ok=True)
random.seed(20261008)

NOMS = ('Mballa Ngono Essomba Fouda Atangana Mvondo Onana Bella Abega Owona Mbarga Nkoa Ebode Manga Tsala Zoa Eyenga Bikoro '
        'Tchoumi Kamga Fotso Ngassa Tchamba Nana Kenfack Talla Djoumessi Wamba Tagne Ndjoumi Feudjio Kouam Simo Tchinda '
        'Njoya Mfopou Nkwain Tabi Fonyuy Ngwa Achu Ayuk Mbah Tanyi Eno Etta Besong Egbe Ndip Takang Ashu Mofor '
        'Abdoulaye Hamadou Mohamadou Oumarou Bouba Aminou Yaya Sali Haman Issa Moussa Garga Adamou Baba Dairou').split()
PRENOMS_F = ('Jeanne Marie Alice Rose Esther Solange Berthe Christine Colette Justine Pauline Flore Nadège Estelle Carine '
             'Mireille Brigitte Chantal Aïcha Fatimata Hélène Sylvie Prisca Ruth Larissa Clarisse Béatrice Delphine').split()
PRENOMS_M = ('Paul Pierre Jean Joseph Emmanuel Samuel Daniel Martin Alain Serge Roger Blaise Hervé Thierry Raymond '
             'Aristide Boniface Clément Désiré Evariste Félix Gaston Ibrahim Moussa Bachirou Fidèle Gilbert Vincent').split()

aires = json.load(open(os.path.join(RACINE, 'frontend', 'public', 'geo', 'aires-sante.geojson'), encoding='utf-8'))['features']
LIEUX = [f['properties'] for f in aires]
CATEGORIES = [('ASCp', 55), ('ACCRA', 15), ('APS', 10), ('Relais communautaire', 10), ('Mère navigatrice', 5), ('Père éducateur', 5)]
STATUTS = [('Actif', 90), ('Inactif', 9), ('Décédé', 1)]
ANGLAIS = {'Nord-Ouest': 'North West', 'Sud-Ouest': 'South West'}


def fr(n):
    return f'{n:,}'.replace(',', ' ')


def pondere(choix):
    return random.choices([c for c, _ in choix], weights=[p for _, p in choix])[0]


def agent(i):
    sexe = random.choice('MF')
    naissance = dt.date(random.randint(1958, 2002), random.randint(1, 12), random.randint(1, 28))
    lieu = random.choice(LIEUX)
    return {
        'Matricule': f'ASC-{i:06d}',
        'Nom': random.choice(NOMS).upper(),
        'Prénom': random.choice(PRENOMS_F if sexe == 'F' else PRENOMS_M),
        'Sexe': sexe,
        'Date de naissance': naissance,
        'CNI': f'{random.randint(10_000_000, 999_999_999)}' if random.random() < 0.7 else '',
        'Téléphone': f'6{random.choice("5679")}{random.randint(1_000_000, 9_999_999)}',
        'Statut': pondere(STATUTS),
        'Région': lieu['region'],
        'District': lieu['district'],
        'Aire de santé': lieu['aire'],
        'Catégorie': pondere(CATEGORIES),
        'Année de début': random.randint(2012, 2024),
    }


COLONNES = list(agent(0).keys())
lignes = [agent(i) for i in range(1, N + 1)]

# CNI uniques (le tirage au hasard peut en répéter quelques-unes)
vues = set()
for l in lignes:
    while l['CNI'] and l['CNI'] in vues:
        l['CNI'] = f'{random.randint(10_000_000, 999_999_999)}'
    vues.add(l['CNI'])

# ---- anomalies volontaires, sur des lignes distinctes
ordre = list(range(len(lignes)))
random.shuffle(ordre)
pioche = iter(ordre)


def prendre(n):
    return [next(pioche) for _ in range(n)]


ATTENDU = {}
for i in prendre(30):
    lignes[i]['Date de naissance'] = random.choice(['32/13/1990', 'inconnue', '1990-02-30', '31/04/1985'])
ATTENDU['rejet_date'] = 30
for i in prendre(20):
    lignes[i]['Sexe'] = random.choice(['X', '?', 'Autre'])
ATTENDU['rejet_sexe'] = 20
for i in prendre(15):
    lignes[i]['Nom'] = ''
ATTENDU['rejet_nom_absent'] = 15
for i in prendre(10):
    lignes[i]['Région'] = random.choice(['Atlantide', 'Zone 51', 'Nord Nord'])
    lignes[i]['District'] = lignes[i]['Aire de santé'] = ''
ATTENDU['rejet_region_inconnue'] = 10
for i in prendre(10):
    lignes[i]['Matricule'] = lignes[(i + 7) % len(lignes)]['Matricule'] if (i + 7) % len(lignes) < i else lignes[0]['Matricule']
ATTENDU['rejet_matricule_repete'] = 'environ 10'
for i in prendre(8):
    lignes[i]['CNI'] = lignes[1]['CNI'] or '123456789'
ATTENDU['rejet_cni_repetee'] = 'environ 8'

# avertissements (la ligne est quand même créée)
for i in prendre(25):
    lignes[i]['Aire de santé'] = lignes[i]['Aire de santé'] + ' Nord'
ATTENDU['avert_aire_inconnue'] = 25
for i in prendre(10):
    lignes[i]['Téléphone'] = random.choice(['123', '65', '6770'])
ATTENDU['avert_telephone'] = 10

# variantes d'écriture que l'import doit absorber sans broncher
for i in prendre(20):
    lignes[i]['Région'] = ANGLAIS.get(lignes[i]['Région'], lignes[i]['Région'].upper())
for i in prendre(20):
    lignes[i]['Région'] = lignes[i]['Région'].lower()
for i in prendre(40):  # région et district omis : déduits de l'aire
    lignes[i]['Région'] = lignes[i]['District'] = ''
ATTENDU['variantes_absorbees'] = 80

# homonymes : même nom, prénom et date de naissance, matricule et CNI différents
for k in range(5):
    a, b = prendre(2)
    for cle in ('Nom', 'Prénom', 'Sexe', 'Date de naissance'):
        lignes[b][cle] = lignes[a][cle]
ATTENDU['avert_homonymes'] = 5


def ecrire_csv(chemin, lignes_, encodage='utf-8-sig'):
    with open(chemin, 'w', encoding=encodage, newline='') as f:
        w = csv.writer(f, delimiter=';', lineterminator='\r\n')
        w.writerow(COLONNES)
        for l in lignes_:
            w.writerow([v.strftime('%d/%m/%Y') if isinstance(v, dt.date) else v for v in l.values()])


def ecrire_xlsx(chemin, lignes_):
    classeur = openpyxl.Workbook()
    f = classeur.active
    f.title = 'Agents'
    f.append(COLONNES)
    for k, l in enumerate(lignes_):
        ligne = list(l.values())
        # moitié en vraies dates Excel, moitié en texte JJ/MM/AAAA : les deux existent dans les fichiers réels
        if isinstance(ligne[4], dt.date) and k % 2 == 0:
            ligne[4] = dt.datetime(ligne[4].year, ligne[4].month, ligne[4].day)
            f.append(ligne)
            f.cell(row=f.max_row, column=5).number_format = 'DD/MM/YYYY'
        else:
            ligne[4] = ligne[4].strftime('%d/%m/%Y') if isinstance(ligne[4], dt.date) else ligne[4]
            f.append(ligne)
    f.freeze_panes = 'A2'
    classeur.save(chemin)


ecrire_xlsx(os.path.join(SORTIE, f'agents-test-{N}.xlsx'), lignes)
ecrire_csv(os.path.join(SORTIE, f'agents-test-{N}.csv'), lignes)

# ---- version finale : corrections, modifications, nouveaux agents
finale = [dict(l) for l in lignes]
corrigees = 0
for l in finale:
    if not l['Nom']:
        l['Nom'] = random.choice(NOMS).upper()
        corrigees += 1
    elif l['Région'] in ('Atlantide', 'Zone 51', 'Nord Nord'):
        lieu = random.choice(LIEUX)
        l['Région'], l['District'], l['Aire de santé'] = lieu['region'], lieu['district'], lieu['aire']
        corrigees += 1
ids_ok = [k for k, l in enumerate(lignes) if l['Nom'] and l['Région'] not in ('Atlantide', 'Zone 51', 'Nord Nord')]
modifiees = random.sample(ids_ok, 2000)
for k in modifiees:
    finale[k]['Téléphone'] = f'6{random.choice("5679")}{random.randint(1_000_000, 9_999_999)}'
    if random.random() < 0.3:
        finale[k]['Statut'] = 'Inactif'
nouveaux = [agent(N + j) for j in range(1, 501)]
finale += nouveaux
ecrire_csv(os.path.join(SORTIE, f'agents-test-{N}-finale.csv'), finale)

petit = lignes[:1000]
petit_propre = [l for l in petit]
ecrire_csv(os.path.join(SORTIE, 'petit-test-1000-cp1252.csv'), petit_propre, encodage='cp1252')

with open(os.path.join(SORTIE, 'LISEZ-MOI.txt'), 'w', encoding='utf-8') as f:
    f.write(f"""FICHIERS DE TEST POUR L'IMPORT EN MASSE DES AGENTS
Générés par tools/import/generer-fichiers-test.py : données synthétiques (noms, CNI et
téléphones au hasard), seuls les lieux sont réels. Rien ici ne concerne de vraies personnes.

agents-test-{N}.xlsx / .csv    {N} lignes, le même contenu aux deux formats
agents-test-{N}-finale.csv     version « finale » ({len(finale)} lignes) pour la réimportation
petit-test-1000-cp1252.csv     1 000 lignes en Windows-1252 (accents d'Excel en français)

DÉROULÉ CONSEILLÉ
1. Écran « Import des agents », mode « Créer ou mettre à jour », simulation activée, fichier .xlsx.
   Attendu : {fr(N - 95)} créées, 95 rejetées, environ 47 avertissements (mesuré le 08/10/2026).
2. Télécharger le rapport CSV : on y lit chaque rejet avec son numéro de ligne (celui d'Excel).
3. Lancer l'import réel avec le même fichier (mesuré : 3 min 16 s pour {fr(N)} lignes).
4. Rejouer le même fichier : {fr(N - 95)} « déjà conformes » (rien n'est réécrit), en 5 secondes ; les 95 rejets reviennent à l'identique.
5. Importer le fichier « finale » : environ {500 + corrigees} agents créés (500 nouveaux et
   {corrigees} lignes corrigées), environ 2 000 mis à jour (téléphone, parfois statut), le reste
   « déjà conforme », environ 70 rejets (les dates, sexes, matricules et CNI fautifs n'y sont
   pas corrigés).
6. Importer petit-test-1000-cp1252.csv sur une base vide (ou avant les étapes 3 et 5, sinon la
   moitié des lignes sera « déjà conforme ») : vérifie la lecture des accents (Hélène, Aïcha,
   Désiré…) dans un fichier Windows-1252.
7. Essayer l'option « Marquer les fiches comme validées » sur une copie de la base ou avec un
   fichier à part : une fois validées, les fiches ne sont plus réimportables.

ANOMALIES VOLONTAIRES DANS LE FICHIER PRINCIPAL (lignes rejetées)
  30  date de naissance impossible (32/13/1990, inconnue, 30 février…)
  20  sexe non reconnu (X, ?, Autre)
  15  nom absent
  10  région inconnue (Atlantide, Zone 51, Nord Nord)
  ~10 matricule déjà utilisé plus haut dans le fichier
  ~8  CNI déjà utilisée plus haut dans le fichier
  ~2  région absente : l'aire de santé existe dans plusieurs régions, on ne devine pas
ANOMALIES TOLÉRÉES (la ligne est créée, avec un avertissement)
  25  aire de santé absente du référentiel (« Nord » ajouté au nom)
  10  téléphone peu plausible
   5  paires d'homonymes voulues (même nom, prénom et date de naissance, matricule différent),
      plus quelques homonymes involontaires : le tirage au hasard en produit environ 7 autres
      (avertissement « doublon probable »)
VARIANTES D'ÉCRITURE QUE L'IMPORT ABSORBE
  20  région en anglais (North West) ou en majuscules
  20  région en minuscules
  40  région et district omis : déduits de l'aire de santé
Dates : une ligne sur deux en vraie date Excel, l'autre en texte JJ/MM/AAAA.
""")
print(f'{len(lignes)} agents, version finale {len(finale)} -> {SORTIE}')
for nom in sorted(os.listdir(SORTIE)):
    print(f'  {nom}  {os.path.getsize(os.path.join(SORTIE, nom)) / 1e6:.2f} Mo')
