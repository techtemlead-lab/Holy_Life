#!/usr/bin/env bash
set -Eeuo pipefail

[[ "${CONFIRM_RESTORE:-}" == "YES_RESTORE_HOLY_LIFE" ]] || {
  echo "Refusing destructive restore. Set CONFIRM_RESTORE=YES_RESTORE_HOLY_LIFE." >&2
  exit 64
}

APP_DIR="${APP_DIR:-/opt/holy-life}"
OPS_ENV="${OPS_ENV:-/etc/holy-life/ops.env}"
ENV_FILE="$APP_DIR/.env.production"
COMPOSE_FILE="$APP_DIR/compose.production.yml"
DOTENV_READER="$APP_DIR/deploy/read-dotenv.py"
TMP_DIR="$(mktemp -d /var/tmp/holy-life-disaster-restore.XXXXXX)"
trap 'rm -rf "$TMP_DIR"' EXIT

# shellcheck disable=SC1090
source "$OPS_ENV"
export RESTIC_REPOSITORY RESTIC_PASSWORD AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY
export AWS_DEFAULT_REGION="${AWS_DEFAULT_REGION:-auto}"
export AWS_REGION="$AWS_DEFAULT_REGION"
export RESTIC_CACHE_DIR="${RESTIC_CACHE_DIR:-/var/cache/holy-life-restic}"

POSTGRES_USER="$(python3 "$DOTENV_READER" "$ENV_FILE" POSTGRES_USER)"
POSTGRES_DB="$(python3 "$DOTENV_READER" "$ENV_FILE" POSTGRES_DB)"

"$APP_DIR/deploy/backup-database.sh" || true
if ! restic dump latest database.dump --tag holy-life > "$TMP_DIR/database.dump" 2>/dev/null; then
  restic dump latest /database.dump --tag holy-life > "$TMP_DIR/database.dump"
fi
test -s "$TMP_DIR/database.dump"

docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" stop app
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T db \
  psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres \
  -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='$POSTGRES_DB' AND pid <> pg_backend_pid();" \
  -c "DROP DATABASE IF EXISTS \"$POSTGRES_DB\";" \
  -c "CREATE DATABASE \"$POSTGRES_DB\" OWNER \"$POSTGRES_USER\";"
cat "$TMP_DIR/database.dump" | docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T db \
  pg_restore --exit-on-error --no-owner --no-privileges -U "$POSTGRES_USER" -d "$POSTGRES_DB"
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" up -d --no-deps --wait app
"$APP_DIR/deploy/health-check.sh" "http://127.0.0.1:$(python3 "$DOTENV_READER" "$ENV_FILE" APP_BIND_PORT 3100)/api/health"
echo "Latest encrypted off-site backup restored successfully."
