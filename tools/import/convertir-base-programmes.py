"""
Met la « Base ASC validée par les programmes » au format que l'import des agents lit tel quel.

Ce fichier est une extraction de la plateforme complétée par les programmes (PNLP, CNLS, PNLT) : mêmes colonnes que
l'extraction, plus l'origine de la fiche et les listes qui désignent l'agent. Quatre de ses intitulés ne sont pas ceux
de l'import, et le GPS y est en deux colonnes :

  instanceID (ODK)               -> instanceID
  Catégorie(s) d'ASC             -> Catégorie
  Montant mensuel (FCFA)         -> Montant mensuel
  Dernière supervision           -> Date de la dernière supervision
  Latitude + Longitude du lieu   -> GPS du lieu de travail  (« lat lon »)
  Besoin de renforcement, Contractualisé : t / f -> oui / non

Les colonnes de suivi (statut de validation, date d'import, origine, listes des programmes, catégorie à la collecte)
et la commune (déjà celle de l'aire de santé au référentiel) ne sont pas reprises.

Usage :  python tools/import/convertir-base-programmes.py <base programmes.xlsx> <sortie.xlsx>
Dépendance : pip install pandas openpyxl
"""
import sys

import pandas as pd

RENOMMER = {
    'instanceID (ODK)': 'instanceID',
    "Catégorie(s) d'ASC": 'Catégorie',
    'Montant mensuel (FCFA)': 'Montant mensuel',
    'Dernière supervision': 'Date de la dernière supervision',
}
BOOLEENS = ['Besoin de renforcement', 'Contractualisé']
ECARTER = [
    'Statut de validation', 'Importé le', 'Origine de la fiche', "Listes des programmes désignant l'agent",
    'Références dans les listes', 'Catégorie à la collecte (avant validation)', 'Commune',
    'Latitude lieu de travail', 'Longitude lieu de travail',
]


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    d = pd.read_excel(sys.argv[1], dtype=str)
    lat, lon = d['Latitude lieu de travail'], d['Longitude lieu de travail']
    d['GPS du lieu de travail'] = (lat + ' ' + lon).where(lat.notna() & lon.notna())
    for c in BOOLEENS:
        d[c] = d[c].map({'t': 'oui', 'f': 'non'})
    d = d.rename(columns=RENOMMER).drop(columns=ECARTER)
    d.to_excel(sys.argv[2], index=False, sheet_name='Agents')
    print(f'{len(d)} lignes, {len(d.columns)} colonnes -> {sys.argv[2]}')


if __name__ == '__main__':
    main()
