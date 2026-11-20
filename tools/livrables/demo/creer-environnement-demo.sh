#!/usr/bin/env bash
# Environnement de démonstration pour les guides et la formation : une base à part (chwml_demo) peuplée d'agents
# FICTIFS, une seconde API (port 3011) et un compte par profil. Ne touche pas à la base chwml_dev.
#
# Prérequis : la pile de développement tourne (docker/docker-compose.yml) ; une sauvegarde de la base
# (docker/scripts/sauvegarder.sh) pour en reprendre le catalogue (rôles, permissions, géographie).
# Usage (sous WSL) :
#   DEMO_PASSWORD='<12 caractères au moins>' tools/livrables/demo/creer-environnement-demo.sh <sauvegarde.dump>
# Les comptes créés : admin.demo, systeme.demo, region.demo, district.demo, aire.demo, controle.demo, partenaire.demo (@exemple.cm).
set -euo pipefail

DUMP="${1:?sauvegarde .dump requise}"
: "${DEMO_PASSWORD:?DEMO_PASSWORD requis (12 caractères au moins)}"
RACINE="$(cd "$(dirname "$0")/../../.." && pwd)"
PG=chwml_postgres
DB=chwml_demo
psql_() { docker exec -i "$PG" psql -U chwml -d "$1" -At -v ON_ERROR_STOP=1 "${@:2}"; }

echo "[1/5] Base ${DB} depuis la sauvegarde (catalogue conservé, agents et comptes vidés)"
echo "DROP DATABASE IF EXISTS ${DB};" | psql_ postgres >/dev/null
echo "CREATE DATABASE ${DB};" | psql_ postgres >/dev/null
echo "CREATE EXTENSION IF NOT EXISTS postgis;" | psql_ "$DB" >/dev/null
docker exec -i "$PG" pg_restore -U chwml -d "$DB" --no-owner --no-privileges < "$DUMP" 2>/dev/null || true
psql_ "$DB" <<'SQL' >/dev/null
TRUNCATE ascp CASCADE;
TRUNCATE audit_log, imports_ascp, synchros_mfl, demandes_modification;
DELETE FROM user_role_assignments;
DELETE FROM users;
SQL

echo "[2/5] API de démonstration (port 3011)"
docker rm -f chwml_api_demo >/dev/null 2>&1 || true
# L'API de démonstration exécute le code COMPILÉ par l'API de développement (dist/) sans le recompiler : deux compilations
# simultanées dans le même dossier se marchent dessus. L'API de développement doit donc tourner (docker/docker-compose.yml).
# Mêmes dépendances que l'API de développement (l'image seule peut être plus ancienne que package.json).
NM="$(docker inspect chwml_api --format '{{range .Mounts}}{{if eq .Destination "/app/node_modules"}}{{.Name}}{{end}}{{end}}')"
[ -n "$NM" ] || { echo "Volume node_modules de chwml_api introuvable." >&2; exit 1; }
docker run -d --name chwml_api_demo --network docker_default -p 3011:3000 \
  -e DATABASE_URL="postgresql://chwml:chwml_dev_secret@postgres:5432/${DB}" -e REDIS_URL=redis://redis:6379 \
  -e JWT_SECRET=demo_jwt_secret_32_chars_minimum_demo -e NODE_ENV=development -e PORT=3000 -e API_PREFIX=api/v1 \
  -e CORS_ORIGINS='http://localhost:5174' \
  -v "${RACINE}/backend:/app" -v "${NM}:/app/node_modules" docker-api node dist/main >/dev/null
for i in $(seq 1 90); do
  code=$(curl -s -o /dev/null -w '%{http_code}' http://localhost:3011/api/v1/acces/menu || true)
  [ "$code" = "401" ] && break; sleep 5
done
[ "$code" = "401" ] || { echo "L'API de démonstration ne répond pas." >&2; exit 1; }

echo "[3/5] Comptes de démonstration"
creer() {  # email role nom prenom
  docker exec -e ADMIN_EMAIL="$1" -e ADMIN_PASSWORD="$DEMO_PASSWORD" -e ADMIN_ROLE="$2" -e ADMIN_NOM="$3" -e ADMIN_PRENOM="$4" \
    chwml_api_demo sh -c 'npm run seed:admin 2>&1 | tail -2'
}
creer admin.demo@exemple.cm ADMIN_NATIONAL Demo Gestionnaire
creer systeme.demo@exemple.cm ADMIN_SYSTEME Demo Systeme
creer region.demo@exemple.cm POINT_FOCAL_REGIONAL Demo PointFocal
creer district.demo@exemple.cm EQUIPE_CADRE_DISTRICT Demo District
creer aire.demo@exemple.cm RESPONSABLE_FOSA Demo Aire
creer controle.demo@exemple.cm UNITE_SIS_AUDIT Demo Controle
creer partenaire.demo@exemple.cm PARTENAIRE_TECHNIQUE Demo Partenaire
psql_ "$DB" -c "UPDATE users SET \"mustChangePassword\" = false;" >/dev/null

echo "[4/5] Agents fictifs"
echo "Import des agents fictifs : API=http://localhost:3011/api/v1 node importer.mjs <fichier> false false (compte admin.demo)."
echo "[5/5] Terminé. API : http://localhost:3011/api/v1 ; base : ${DB}."
