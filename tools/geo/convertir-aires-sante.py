"""
Convertit le shapefile des aires de santé de la DOSTS (AIRE_SANTE_2024) en :

  - backend/src/database/data/districts-aires-sante.csv : districts et aires de
    santé au format d'import du référentiel (voir modele-import-localites.csv) ;
  - frontend/public/geo/districts.geojson et aires-sante.geojson : fonds de carte
    simplifiés pour l'analytique.

Usage :  python tools/geo/convertir-aires-sante.py <dossier du shapefile> [--sans-geojson]
Dépendances : pip install pyshp shapely

Le shapefile n'est pas versionné (66 Mo) ; seuls ses dérivés le sont.

Pourquoi des clés recalculées : Code_DS et Code_AS ne sont PAS uniques dans la
source (8 districts créés par scission reprennent le code de leur district
d'origine ; 14 aires partagent un code). Un code partagé devient donc
DS-<NOM> (district) ou <code>-<NOM> (aire) pour lever l'ambiguïté. Quand la DOSTS aura corrigé ses codes, les
clés changeront : relire la sortie « codes ambigus » avant de rejouer.
"""
import collections
import csv
import json
import os
import re
import sys
import unicodedata

import shapefile
from shapely.geometry import MultiPolygon, Polygon, mapping, shape
from shapely.ops import unary_union

RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
CSV_LOCALITES = os.path.join(RACINE, 'backend', 'src', 'database', 'data', 'localites-cameroun.csv')
CSV_SORTIE = os.path.join(RACINE, 'backend', 'src', 'database', 'data', 'districts-aires-sante.csv')
GEO_SORTIE = os.path.join(RACINE, 'frontend', 'public', 'geo')

# Code_Reg de la source -> codeSource des régions déjà dans le référentiel.
REGIONS = {
    '01': 'CM-CE', '02': 'CM-ES', '03': 'CM-LT', '04': 'CM-NO', '05': 'CM-NW',
    '06': 'CM-OU', '07': 'CM-SW', '08': 'CM-AD', '09': 'CM-EN', '10': 'CM-SU',
}
TOLERANCE_AIRES = 0.004      # degrés, soit environ 400 m
TOLERANCE_DISTRICTS = 0.006


def propre(texte):
    """Espaces et retours chariot parasites (« Lipenja\\r\\n » dans la source)."""
    return ' '.join((texte or '').split())


def cle(texte):
    s = unicodedata.normalize('NFKD', texte).encode('ascii', 'ignore').decode().upper()
    return re.sub(r'[^A-Z0-9]+', '-', s).strip('-')


def arrondir(coordonnees, n=4):
    if isinstance(coordonnees[0], (int, float)):
        return [round(coordonnees[0], n), round(coordonnees[1], n)]
    return [arrondir(c, n) for c in coordonnees]


def fondre(geometries):
    """Fusionne les aires d'un district en comblant les interstices entre polygones voisins."""
    g = unary_union(geometries).buffer(0.002).buffer(-0.002)
    polygones = [g] if g.geom_type == 'Polygon' else list(g.geoms)
    # on garde les vrais enclaves (district urbain dans un district rural), pas les interstices
    return MultiPolygon([
        Polygon(p.exterior, [i for i in p.interiors if Polygon(i).area > 1e-3])
        for p in polygones
    ])


def feature(geometrie, proprietes, tolerance):
    g = geometrie.simplify(tolerance, preserve_topology=True)
    m = mapping(g)
    return {
        'type': 'Feature',
        'properties': proprietes,
        'geometry': {'type': m['type'], 'coordinates': arrondir(m['coordinates'])},
    }


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    dossier = sys.argv[1]
    avec_geojson = '--sans-geojson' not in sys.argv

    base = os.path.join(dossier, 'AIRE_SANTE_2024')
    lecteur = shapefile.Reader(base, encoding='utf-8')
    champs = [f[0] for f in lecteur.fields[1:]]
    lignes = []
    for sr in lecteur.iterShapeRecords():
        r = dict(zip(champs, sr.record))
        r['_g'] = shape(sr.shape.__geo_interface__)
        lignes.append(r)

    noms_regions = {}
    with open(CSV_LOCALITES, encoding='utf-8') as f:
        for l in csv.DictReader(f):
            if l['type'] == 'REGION':
                noms_regions[l['codeSource']] = l['nom']

    # ---- districts : identifiés par leur nom (205), pas par Code_DS
    noms_par_code = collections.defaultdict(set)
    codes_par_nom = collections.defaultdict(set)
    for r in lignes:
        noms_par_code[r['Code_DS']].add(propre(r['District_S']))
        codes_par_nom[propre(r['District_S'])].add(r['Code_DS'])
    ambigus_ds = {c for c, n in noms_par_code.items() if len(n) > 1}

    def cle_district(r):
        nom = propre(r['District_S'])
        if len(noms_par_code[r['Code_DS']]) == 1 and len(codes_par_nom[nom]) == 1:
            return f"DS-{r['Code_DS']}"
        return f"DS-{cle(nom)}"

    districts = {}
    for r in lignes:
        k = cle_district(r)
        d = districts.setdefault(k, {'nom': propre(r['District_S']), 'region': REGIONS[r['Code_Reg']], 'geoms': []})
        if d['region'] != REGIONS[r['Code_Reg']]:
            sys.exit(f'District {k} à cheval sur deux régions')
        d['geoms'].append(r['_g'])

    # ---- aires : Code_AS, désambiguïsé par le nom quand il est partagé
    codes_as = collections.Counter(r['Code_AS'] for r in lignes)
    ambigus_as = {c for c, n in codes_as.items() if n > 1}
    aires = []
    for r in lignes:
        code = r['Code_AS']
        if code in ambigus_as:
            code = f"{code}-{cle(propre(r['Nom_AS']))}"
        aires.append((code, r))
    doublons = [c for c, n in collections.Counter(c for c, _ in aires).items() if n > 1]
    if doublons:
        sys.exit(f'Codes encore ambigus : {doublons}')

    # ---- CSV d'import
    with open(CSV_SORTIE, 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow(['type', 'nom', 'codeSource', 'parentCodeSource', 'validiteDebut'])
        for k, d in sorted(districts.items()):
            w.writerow(['DISTRICT', d['nom'], k, d['region'], ''])
        for code, r in sorted(aires):
            w.writerow(['AIRE_DE_SANTE', propre(r['Nom_AS']), code, cle_district(r), ''])
    print(f'{len(districts)} districts, {len(aires)} aires -> {CSV_SORTIE}')
    print('codes de district ambigus :', sorted(ambigus_ds))
    print('codes d\'aire ambigus      :', sorted(ambigus_as))

    if not avec_geojson:
        return

    # ---- fonds de carte
    os.makedirs(GEO_SORTIE, exist_ok=True)
    fc_districts = {'type': 'FeatureCollection', 'features': [
        feature(fondre(d['geoms']), {
            'district': d['nom'], 'region': noms_regions[d['region']], 'code': k,
        }, TOLERANCE_DISTRICTS)
        for k, d in sorted(districts.items())
    ]}
    fc_aires = {'type': 'FeatureCollection', 'features': [
        feature(r['_g'], {
            'aire': propre(r['Nom_AS']), 'district': propre(r['District_S']),
            'region': noms_regions[REGIONS[r['Code_Reg']]], 'code': code,
        }, TOLERANCE_AIRES)
        for code, r in sorted(aires, key=lambda x: x[0])
    ]}
    for nom, fc in (('districts.geojson', fc_districts), ('aires-sante.geojson', fc_aires)):
        chemin = os.path.join(GEO_SORTIE, nom)
        with open(chemin, 'w', encoding='utf-8') as f:
            json.dump(fc, f, ensure_ascii=False, separators=(',', ':'))
        print(f'{nom}: {len(fc["features"])} polygones, {os.path.getsize(chemin) / 1e6:.2f} Mo')


if __name__ == '__main__':
    main()
