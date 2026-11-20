#!/usr/bin/env bash
# Restauration d'une sauvegarde CHWML.
#
# Usage :
#   docker/scripts/restaurer.sh --verifier <fichier.dump>
#       Restaure dans une base jetable (chwml_verif), compte les agents, puis la supprime.
#       Ne touche pas à la base en service : c'est le test de restauration à faire chaque mois.
#   docker/scripts/restaurer.sh --remplacer <fichier.dump>
#       Remplace la base en service par la sauvegarde. Contrôle d'abord l'empreinte et la lisibilité du fichier,
#       fait une copie de sécurité de la base actuelle (à côté du fichier), arrête l'API, restaure, vérifie le
#       nombre d'agents, redémarre l'API. Demande de retaper le nom de la base pour confirmer. Si la base actuelle est
#       trop abîmée pour être copiée, CHWML_SANS_COPIE_SECURITE=oui permet de poursuivre sans cette copie.
#       En cas d'échec après la suppression de la base, l'API reste ARRÊTÉE : elle redémarrerait sur une base vide.
# Nom de la base et conteneurs : voir _commun.sh (docker/.env).
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/_commun.sh"

MODE="${1:-}"
FICHIER="${2:-}"
[ -n "$MODE" ] && [ -f "$FICHIER" ] || { sed -n '2,14p' "$0" | sed 's/^# \{0,1\}//'; exit 2; }
FICHIER="$(cd "$(dirname "$FICHIER")" && pwd)/$(basename "$FICHIER")"

psql_() { docker exec -i "$PG" psql -U "$UTIL" -d "$1" -At -v ON_ERROR_STOP=1; }
compter() { echo 'SELECT count(*) FROM ascp;' | psql_ "$1"; }

controler_fichier() {
  docker exec -i "$PG" pg_restore -l < "$FICHIER" >/dev/null || { echo "ERREUR : fichier illisible par pg_restore." >&2; exit 1; }
  # base_<base>_<AAAA-MM-JJ_HHMM>.dump  ->  chwml_<AAAA-MM-JJ_HHMM>.sha256
  horo="$(basename "$FICHIER" .dump | grep -oE '[0-9]{4}-[0-9]{2}-[0-9]{2}_[0-9]{4}$' || true)"
  somme="$(dirname "$FICHIER")/chwml_${horo}.sha256"
  if [ -n "$horo" ] && [ -f "$somme" ]; then
    ( cd "$(dirname "$FICHIER")" && sha256sum -c --ignore-missing "$(basename "$somme")" >/dev/null ) \
      || { echo "ERREUR : l'empreinte ne correspond pas, le fichier est altéré." >&2; exit 1; }
    echo "Empreinte conforme."
  else
    echo "ATTENTION : fichier d'empreintes introuvable, intégrité non contrôlée." >&2
  fi
}

case "$MODE" in
  --verifier)
    CIBLE="chwml_verif"
    controler_fichier
    supprimer_cible() { echo "DROP DATABASE IF EXISTS ${CIBLE};" | psql_ postgres >/dev/null 2>&1 || true; }
    trap supprimer_cible EXIT
    echo "Restauration de $(basename "$FICHIER") dans la base jetable ${CIBLE}…"
    supprimer_cible
    echo "CREATE DATABASE ${CIBLE};" | psql_ postgres >/dev/null
    docker exec -i "$PG" pg_restore -U "$UTIL" -d "$CIBLE" --no-owner --no-privileges --exit-on-error < "$FICHIER"
    AGENTS="$(compter "$CIBLE")"
    UTILISATEURS="$(echo 'SELECT count(*) FROM users;' | psql_ "$CIBLE")"
    LOCALITES="$(echo 'SELECT count(*) FROM localites;' | psql_ "$CIBLE")"
    [ "$AGENTS" != "0" ] || { echo "ERREUR : aucun agent restauré." >&2; exit 1; }
    echo "Restauration vérifiée : ${AGENTS} agents, ${UTILISATEURS} utilisateurs, ${LOCALITES} localités. Base jetable supprimée."
    ;;
  --remplacer)
    controler_fichier
    echo "ATTENTION : la base '${BASE}' va être REMPLACÉE par $(basename "$FICHIER")."
    echo "Agents actuellement en base : $(compter "$BASE" 2>/dev/null || echo 'inconnu')."
    read -r -p "Retapez le nom de la base pour confirmer : " REP
    [ "$REP" = "$BASE" ] || { echo "Annulé."; exit 1; }
    SECURITE="$(dirname "$FICHIER")/securite_avant_restauration_${BASE}_$(date +%Y-%m-%d_%H%M).dump"
    echo "Copie de sécurité de la base actuelle -> ${SECURITE}"
    if ! docker exec "$PG" pg_dump -U "$UTIL" -Fc "$BASE" > "$SECURITE" || [ ! -s "$SECURITE" ]; then
      rm -f "$SECURITE"
      if [ "${CHWML_SANS_COPIE_SECURITE:-}" = "oui" ]; then
        echo "ATTENTION : copie de sécurité impossible, restauration poursuivie sans elle (CHWML_SANS_COPIE_SECURITE=oui)." >&2
        SECURITE="(aucune)"
      else
        echo "ERREUR : la base actuelle n'a pas pu être copiée, restauration annulée. Si elle est trop abîmée, relancer avec CHWML_SANS_COPIE_SECURITE=oui." >&2
        exit 1
      fi
    fi
    docker stop "$API" >/dev/null
    echo "L'API est arrêtée pendant la restauration."
    echo "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='${BASE}' AND pid<>pg_backend_pid();" | psql_ postgres >/dev/null
    echo "DROP DATABASE ${BASE};" | psql_ postgres >/dev/null
    echo "CREATE DATABASE ${BASE};" | psql_ postgres >/dev/null
    if ! docker exec -i "$PG" pg_restore -U "$UTIL" -d "$BASE" --no-owner --no-privileges --exit-on-error < "$FICHIER"; then
      echo "ERREUR : la restauration a échoué ; l'API reste ARRÊTÉE (sur une base vide elle recréerait un schéma vierge)." >&2
      [ "$SECURITE" = "(aucune)" ] || echo "  La base d'avant est conservée dans ${SECURITE} : docker/scripts/restaurer.sh --remplacer ${SECURITE}" >&2
      exit 1
    fi
    AGENTS="$(compter "$BASE")"
    [ "${AGENTS:-0}" != "0" ] || { echo "ERREUR : aucun agent après restauration ; l'API reste ARRÊTÉE." >&2; exit 1; }
    docker start "$API" >/dev/null
    echo "Restauration terminée : ${AGENTS} agents. L'API redémarre ; copie de sécurité conservée : ${SECURITE}"
    ;;
  *) echo "Mode inconnu : $MODE" >&2; exit 2 ;;
esac
