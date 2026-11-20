#!/usr/bin/env bash
# Sauvegarde de la plateforme CHWML : base PostgreSQL (format custom pg_dump) et photos des agents.
#
# Usage :  docker/scripts/sauvegarder.sh [dossier de destination]     (par défaut : ./chwml-sauvegardes)
# Le nom de la base, l'utilisateur et les conteneurs viennent de docker/.env (DATABASE_NAME, DATABASE_USER) ;
# à défaut, ceux du poste de développement. Autres variables : CHWML_PG_CONTAINER, CHWML_API_CONTAINER,
# CHWML_RETENTION_JOURS (30). Chaque ligne affichée est datée (heure du Cameroun) : le journal sert de preuve.
#
# Produit, dans le dossier de destination (droits 600) :
#   base_<base>_<AAAA-MM-JJ_HHMM>.dump          base complète
#   chwml_uploads_<AAAA-MM-JJ_HHMM>.tar.gz      photos des agents
#   chwml_<AAAA-MM-JJ_HHMM>.sha256              empreintes des fichiers produits
# puis supprime les sauvegardes (et copies de sécurité de restauration) de plus de CHWML_RETENTION_JOURS jours.
# Codes de sortie : 0 tout est bon ; 1 la base n'a pas pu être sauvegardée (fichiers incomplets supprimés) ;
# 3 la base est sauvegardée mais pas les photos (le dump est conservé : l'échec des photos ne doit jamais coûter la base).
# Une sauvegarde qui n'a jamais été restaurée n'est pas une sauvegarde : voir restaurer.sh --verifier.
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/_commun.sh"

RETENTION="${CHWML_RETENTION_JOURS:-30}"
DEST="${1:-./chwml-sauvegardes}"
HORO="$(date +%Y-%m-%d_%H%M)"
mkdir -p "$DEST"
DUMP="$DEST/base_${BASE}_${HORO}.dump"
PHOTOS="$DEST/chwml_uploads_${HORO}.tar.gz"
SOMMES="$DEST/chwml_${HORO}.sha256"
log() { echo "$(horodatage) $*"; }

DUMP_BON=0
nettoyer_si_echec() {
  rc=$?
  if [ $rc -ne 0 ]; then
    rm -f "$PHOTOS" "$SOMMES"
    [ "$DUMP_BON" -eq 1 ] || rm -f "$DUMP"
    log "ERREUR : sauvegarde interrompue (code $rc), fichiers incomplets supprimés."
  fi
  exit $rc
}
trap nettoyer_si_echec EXIT

log "[1/4] Base ${BASE} (utilisateur ${UTIL}) -> ${DUMP}"
docker exec "$PG" pg_dump -U "$UTIL" -Fc "$BASE" > "$DUMP"
[ -s "$DUMP" ] || { log "Sauvegarde de la base vide."; exit 1; }
docker exec -i "$PG" pg_restore -l < "$DUMP" >/dev/null   # le fichier doit être lisible par pg_restore
DUMP_BON=1

log "[2/4] Photos -> ${PHOTOS}"
PHOTOS_BON=1
if ! docker exec "$API" tar -C /app -czf - uploads > "$PHOTOS" || [ ! -s "$PHOTOS" ]; then
  rm -f "$PHOTOS"; PHOTOS_BON=0
  log "ERREUR : photos non sauvegardées (conteneur ${API} arrêté ?). La base, elle, est sauvegardée."
fi

log "[3/4] Empreintes -> ${SOMMES}"
(
  cd "$DEST"
  if [ "$PHOTOS_BON" -eq 1 ]; then
    sha256sum "$(basename "$DUMP")" "$(basename "$PHOTOS")"
  else
    sha256sum "$(basename "$DUMP")"
  fi > "$(basename "$SOMMES")"
)

log "[4/4] Suppression des sauvegardes de plus de ${RETENTION} jours"
find "$DEST" -maxdepth 1 -type f \( -name 'base_*.dump' -o -name 'chwml_uploads_*.tar.gz' -o -name 'chwml_*.sha256' -o -name 'securite_avant_restauration_*.dump' \) \
  -mtime +"$RETENTION" -print -delete | sed 's/^/  supprimé : /' || true

trap - EXIT
if [ "$PHOTOS_BON" -eq 1 ]; then
  log "Sauvegarde terminée : $(du -h "$DUMP" | cut -f1) (base), $(du -h "$PHOTOS" | cut -f1) (photos)."
else
  log "Sauvegarde INCOMPLÈTE : $(du -h "$DUMP" | cut -f1) (base), photos absentes."
  exit 3
fi
