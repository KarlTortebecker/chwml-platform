#!/usr/bin/env bash
# Réglages communs aux scripts d'exploitation (sauvegarder.sh, restaurer.sh, sonde.sh).
# Lit docker/.env quand il existe (même fichier que la pile), puis applique les valeurs par défaut du poste de développement.
# Les variables déjà présentes dans l'environnement l'emportent sur le fichier. Tolère les fins de ligne Windows (CRLF),
# les espaces autour des valeurs, les valeurs entre guillemets et une dernière ligne sans saut de ligne.

RACINE_CHWML="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
if [ -f "$RACINE_CHWML/docker/.env" ]; then
  while IFS='=' read -r cle valeur || [ -n "$cle" ]; do
    cle="${cle%$'\r'}"; valeur="${valeur%$'\r'}"
    case "$cle" in ''|\#*) continue ;; esac
    cle="${cle//[[:space:]]/}"
    [[ "$cle" =~ ^[A-Za-z_][A-Za-z0-9_]*$ ]] || continue
    valeur="${valeur#"${valeur%%[![:space:]]*}"}"
    valeur="${valeur%"${valeur##*[![:space:]]}"}"
    if [[ "$valeur" == \"*\" ]]; then valeur="${valeur#\"}"; valeur="${valeur%\"}"; fi
    if [[ "$valeur" == \'*\' ]]; then valeur="${valeur#\'}"; valeur="${valeur%\'}"; fi
    [ -z "${!cle+x}" ] && export "$cle=$valeur"
  done < "$RACINE_CHWML/docker/.env"
fi

PG="${CHWML_PG_CONTAINER:-chwml_postgres}"
API="${CHWML_API_CONTAINER:-chwml_api}"
BASE="${DATABASE_NAME:-chwml_dev}"
UTIL="${DATABASE_USER:-chwml}"
umask 077   # sauvegardes et journaux lisibles par le seul compte d'exploitation
horodatage() { TZ=Africa/Douala date '+%F %T'; }
