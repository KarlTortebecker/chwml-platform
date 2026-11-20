#!/usr/bin/env bash
# Sonde d'exploitation : à lancer toutes les 5 minutes par cron. Écrit une ligne par problème et sort avec un code non nul,
# ce qui permet de la brancher sur la supervision du MINSANTE (Nagios, Zabbix, courriel de cron…).
#
# Usage :  docker/scripts/sonde.sh [dossier des sauvegardes]
# Variables : CHWML_URL_SONDE (par défaut http://<CHWML_WEB_BIND ou localhost>:<CHWML_WEB_PORT ou 8080>/api/v1/health),
#             CHWML_DISQUE_MAX (80, en %), CHWML_SAUVEGARDE_MAX_HEURES (26), CHWML_JOURNAL (journal des disponibilités)
# Si CHWML_JOURNAL est renseigné, chaque passage y ajoute « date;OK|KO » (heure du Cameroun) ; KO = service muet, base qui
# n'accepte plus de connexions OU conteneur arrêté. tools/livrables/disponibilite-journal.py en tire les minutes
# d'indisponibilité du rapport mensuel de maintenance : les KO et aussi les passages manquants (machine éteinte, cron
# arrêté) y sont comptés.
# Codes : 0 tout va bien ; 1 service ou base ; 2 conteneur arrêté ; 3 disque ; 4 sauvegarde absente ou trop ancienne.
set -uo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/_commun.sh"

HOTE_WEB="${CHWML_WEB_BIND:-localhost}"; [ "$HOTE_WEB" = "0.0.0.0" ] && HOTE_WEB=localhost
URL="${CHWML_URL_SONDE:-http://${HOTE_WEB}:${CHWML_WEB_PORT:-8080}/api/v1/health}"
DISQUE_MAX="${CHWML_DISQUE_MAX:-80}"
SAUVEGARDE_MAX_H="${CHWML_SAUVEGARDE_MAX_HEURES:-26}"
DEST="${1:-}"
code=0
service=OK
alerte() { echo "$(horodatage) ALERTE : $1"; [ "$code" -eq 0 ] && code=$2; }

if ! curl -fsS --max-time 10 "$URL" 2>/dev/null | grep -q '"status":"ok"'; then alerte "le service ne répond pas ($URL)" 1; service=KO; fi
for c in "$PG" "$API" chwml_web; do
  [ "$(docker inspect -f '{{.State.Running}}' "$c" 2>/dev/null)" = "true" ] || { alerte "conteneur $c arrêté ou absent" 2; service=KO; }
done
# la base répond-elle vraiment ? (/api/v1/health ne l'interroge pas)
docker exec "$PG" pg_isready -U "$UTIL" -d "$BASE" >/dev/null 2>&1 || { alerte "la base ${BASE} n'accepte pas de connexions" 1; service=KO; }
for dossier in / ${DEST:+"$DEST"}; do
  occ="$(df -P "$dossier" 2>/dev/null | awk 'NR==2{gsub("%","",$5); print $5}')"
  [ "${occ:-0}" -lt "$DISQUE_MAX" ] || alerte "disque occupé à ${occ} % sur ${dossier} (seuil ${DISQUE_MAX} %)" 3
done
if [ -n "$DEST" ]; then
  derniere="$(find "$DEST" -maxdepth 1 -name 'base_*.dump' -printf '%T@\n' 2>/dev/null | sort -n | tail -1)"
  if [ -z "$derniere" ]; then
    alerte "aucune sauvegarde dans $DEST" 4
  else
    age_h=$(( ( $(date +%s) - ${derniere%.*} ) / 3600 ))
    [ "$age_h" -le "$SAUVEGARDE_MAX_H" ] || alerte "dernière sauvegarde vieille de ${age_h} h (seuil ${SAUVEGARDE_MAX_H} h)" 4
  fi
fi
if [ -n "${CHWML_JOURNAL:-}" ]; then
  mkdir -p "$(dirname "$CHWML_JOURNAL")" && echo "$(horodatage);${service}" >> "$CHWML_JOURNAL" \
    || echo "$(horodatage) ALERTE : journal de disponibilité illisible ou non inscriptible ($CHWML_JOURNAL)" >&2
fi
exit "$code"
