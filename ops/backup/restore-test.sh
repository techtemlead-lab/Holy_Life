#!/usr/bin/env bash
set -Eeuo pipefail

APP_DIR="${APP_DIR:-/opt/holy-life}"
OPS_ENV="${OPS_ENV:-/etc/holy-life/ops.env}"
ENV_FILE="$APP_DIR/.env.production"
COMPOSE_FILE="$APP_DIR/compose.production.yml"
DOTENV_READER="$APP_DIR/deploy/read-dotenv.py"
STATE_DIR="${STATE_DIR:-/var/lib/holy-life-ops}"
LOCK_FILE="$STATE_DIR/restore-test.lock"
SUCCESS_FILE="$STATE_DIR/last-restore-test-success"
TMP_DIR="$(mktemp -d /var/tmp/holy-life-restore-test.XXXXXX)"
TEST_DB="holy_life_restore_test_$(date +%s)"

umask 077
mkdir -p "$STATE_DIR"
exec 9>"$LOCK_FILE"
flock -n 9 || { echo "Another restore test is running."; exit 75; }
trap 'rm -rf "$TMP_DIR"' EXIT

# shellcheck disable=SC1090
source "$OPS_ENV"
export RESTIC_REPOSITORY RESTIC_PASSWORD AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY
export AWS_DEFAULT_REGION="${AWS_DEFAULT_REGION:-auto}"
export AWS_REGION="$AWS_DEFAULT_REGION"
export RESTIC_CACHE_DIR="${RESTIC_CACHE_DIR:-/var/cache/holy-life-restic}"

POSTGRES_USER="$(python3 "$DOTENV_READER" "$ENV_FILE" POSTGRES_USER)"
POSTGRES_DB="$(python3 "$DOTENV_READER" "$ENV_FILE" POSTGRES_DB)"

printf '[restore-test] Downloading latest encrypted database dump...\n'
if ! restic dump latest database.dump --tag holy-life > "$TMP_DIR/database.dump" 2>/dev/null; then
  restic dump latest /database.dump --tag holy-life > "$TMP_DIR/database.dump"
fi
test -s "$TMP_DIR/database.dump"

cleanup_db() {
  docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T db \
    psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres \
    -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='$TEST_DB' AND pid <> pg_backend_pid();" \
    -c "DROP DATABASE IF EXISTS \"$TEST_DB\";" >/dev/null 2>&1 || true
}
trap 'cleanup_db; rm -rf "$TMP_DIR"' EXIT

cleanup_db
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T db \
  createdb -U "$POSTGRES_USER" -T template0 "$TEST_DB"
cat "$TMP_DIR/database.dump" | docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T db \
  pg_restore --exit-on-error --no-owner --no-privileges -U "$POSTGRES_USER" -d "$TEST_DB"

MIGRATIONS="$(docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T db \
  psql -At -U "$POSTGRES_USER" -d "$TEST_DB" -c 'SELECT count(*) FROM "_prisma_migrations" WHERE "finished_at" IS NOT NULL;')"
TABLES="$(docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T db \
  psql -At -U "$POSTGRES_USER" -d "$TEST_DB" -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='public';")"
CMS_TABLE="$(docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T db \
  psql -At -U "$POSTGRES_USER" -d "$TEST_DB" -c "SELECT to_regclass('\"WebsitePage\"') IS NOT NULL;")"

[[ "${MIGRATIONS:-0}" -gt 0 ]] || { echo "Restore test failed: no completed Prisma migrations." >&2; exit 4; }
[[ "${TABLES:-0}" -gt 10 ]] || { echo "Restore test failed: too few restored tables." >&2; exit 4; }
[[ "$CMS_TABLE" == "t" ]] || { echo "Restore test failed: Phase 4 CMS table missing." >&2; exit 4; }

cleanup_db
date -u +%Y-%m-%dT%H:%M:%SZ > "$SUCCESS_FILE"
printf '[restore-test] Restore verification passed. Source DB: %s, tables: %s, migrations: %s.\n' "$POSTGRES_DB" "$TABLES" "$MIGRATIONS"
