"""Calcule les minutes d'indisponibilité d'une période à partir du journal de la sonde (docker/scripts/sonde.sh).

Usage :  python tools/livrables/disponibilite-journal.py --journal ~/chwml-logs/sonde.csv --mois 2026-12 [--pas 5] [--planifiee 20]
Le journal contient « AAAA-MM-JJ HH:MM:SS;OK|KO » (heure du Cameroun), un passage toutes les `pas` minutes.
Règles :
  - un passage KO compte `pas` minutes d'indisponibilité ;
  - un trou plus long que `pas` + 2 minutes entre deux passages (machine éteinte, cron arrêté, serveur redémarré) compte
    comme indisponibilité : sans passage, on ne peut pas affirmer que le service répondait ;
  - le début et la fin de la période comptent comme des trous s'il n'y a pas de passage près des bornes.
Écrit le bloc « disponibilite » à coller dans le fichier de données du rapport (source_mesure et détail compris), et
liste les trous et les séries de KO pour les rattacher à des incidents.
"""
import argparse
import calendar
import datetime as dt
import json
import re
import sys


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--journal', required=True)
    ap.add_argument('--mois', required=True)
    ap.add_argument('--pas', type=int, default=5)
    ap.add_argument('--planifiee', type=int, default=0, help="minutes de maintenance annoncée à l'avance")
    a = ap.parse_args()
    if not re.fullmatch(r'\d{4}-(0[1-9]|1[0-2])', a.mois):
        sys.exit('--mois : format AAAA-MM attendu')
    annee, mois = int(a.mois[:4]), int(a.mois[5:])
    debut = dt.datetime(annee, mois, 1)
    fin = dt.datetime(annee + (mois == 12), mois % 12 + 1, 1)
    arret = min(fin, dt.datetime.now())
    passages = []
    try:
        with open(a.journal, encoding='utf-8-sig') as f:
            for n, ligne in enumerate(f, 1):
                ligne = ligne.strip()
                if not ligne:
                    continue
                m = re.fullmatch(r'(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2});(OK|KO)', ligne)
                if not m:
                    sys.exit(f'{a.journal}, ligne {n} : format inattendu « {ligne} »')
                t = dt.datetime.strptime(m.group(1), '%Y-%m-%d %H:%M:%S')
                if debut <= t < arret:
                    passages.append((t, m.group(2)))
    except OSError as e:
        sys.exit(f'Journal illisible : {a.journal} ({e.strerror})')
    if not passages:
        sys.exit('Aucun passage de la sonde sur la période : aucune mesure possible (la disponibilité ne peut pas être affirmée).')
    passages.sort()
    tolerance = dt.timedelta(minutes=a.pas + 2)
    ko = sum(1 for _, s in passages if s == 'KO') * a.pas
    trous, series = [], []
    bornes = [(debut, None)] + passages + [(arret, None)]
    for (t0, _), (t1, _) in zip(bornes, bornes[1:]):
        if t1 - t0 > tolerance:
            trous.append((t0, t1))
    minutes_trous = int(sum((t1 - t0).total_seconds() - a.pas * 60 for t0, t1 in trous) // 60)
    serie = None
    for t, s in passages:
        if s == 'KO':
            serie = [t, t] if serie is None or t - serie[1] > tolerance else [serie[0], t]
            if serie not in series and len(series) and series[-1][0] == serie[0]:
                series[-1] = serie
            elif serie not in series:
                series.append(serie)
        else:
            serie = None
    subie = ko + max(0, minutes_trous)
    print(f'Passages lus : {len(passages)} sur {int((arret - debut).total_seconds() // 60 // a.pas)} attendus.')
    print(f'KO : {ko} min ; trous sans passage : {max(0, minutes_trous)} min ({len(trous)} trou(s)).')
    for t0, t1 in trous:
        print(f'  trou : {t0:%d/%m %H:%M} -> {t1:%d/%m %H:%M} ({int((t1 - t0).total_seconds() // 60)} min)')
    for t0, t1 in series:
        print(f'  KO   : {t0:%d/%m %H:%M} -> {t1:%d/%m %H:%M}')
    print(json.dumps({'disponibilite': {
        'indisponibilite_planifiee_minutes': a.planifiee, 'indisponibilite_subie_minutes': subie,
        'source_mesure': f'Journal de la sonde docker/scripts/sonde.sh (un passage toutes les {a.pas} minutes), {len(passages)} passages ; les trous sans passage sont comptés comme indisponibles',
        'detail': f'{ko} min de passages KO et {max(0, minutes_trous)} min sans passage.'}}, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
