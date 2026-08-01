#!/usr/bin/env bash
set -Eeuo pipefail

APP_DIR="${APP_DIR:-/opt/holy-life}"
OPS_ENV="${OPS_ENV:-/etc/holy-life/ops.env}"
ENV_FILE="$APP_DIR/.env.production"
COMPOSE_FILE="$APP_DIR/compose.production.yml"
DOTENV_READER="$APP_DIR/deploy/read-dotenv.py"
STATE_DIR="${STATE_DIR:-/var/lib/holy-life-ops}"
STAGE_ROOT="$STATE_DIR/backup-stage"
LOCK_FILE="$STATE_DIR/offsite-backup.lock"
SUCCESS_FILE="$STATE_DIR/last-backup-success"

umask 077
mkdir -p "$STATE_DIR" "$STAGE_ROOT"
exec 9>"$LOCK_FILE"
flock -n 9 || { echo "Another off-site backup is already running."; exit 75; }

[[ -r "$OPS_ENV" ]] || { echo "Missing $OPS_ENV" >&2; exit 2; }
[[ -r "$ENV_FILE" && -r "$COMPOSE_FILE" && -x "$DOTENV_READER" ]] || {
  echo "Holy Life deployment files are incomplete." >&2
  exit 2
}

# shellcheck disable=SC1090
source "$OPS_ENV"
: "${RESTIC_REPOSITORY:?RESTIC_REPOSITORY is required}"
: "${RESTIC_PASSWORD:?RESTIC_PASSWORD is required}"
: "${AWS_ACCESS_KEY_ID:?AWS_ACCESS_KEY_ID is required}"
: "${AWS_SECRET_ACCESS_KEY:?AWS_SECRET_ACCESS_KEY is required}"

export RESTIC_REPOSITORY RESTIC_PASSWORD AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY
export AWS_DEFAULT_REGION="${AWS_DEFAULT_REGION:-auto}"
export AWS_REGION="$AWS_DEFAULT_REGION"
export RESTIC_CACHE_DIR="${RESTIC_CACHE_DIR:-/var/cache/holy-life-restic}"
mkdir -p "$RESTIC_CACHE_DIR"

POSTGRES_USER="$(python3 "$DOTENV_READER" "$ENV_FILE" POSTGRES_USER)"
POSTGRES_DB="$(python3 "$DOTENV_READER" "$ENV_FILE" POSTGRES_DB)"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
STAGE="$STAGE_ROOT/$STAMP"
mkdir -p "$STAGE/release"
cleanup() { rm -rf "$STAGE"; }
trap cleanup EXIT

DB_ID="$(docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" ps -q db)"
[[ -n "$DB_ID" ]] || { echo "Database container is unavailable." >&2; exit 3; }
[[ "$(docker inspect --format '{{.State.Running}}' "$DB_ID")" == "true" ]] || {
  echo "Database container is not running." >&2
  exit 3
}

printf '[backup] Creating PostgreSQL custom-format dump...\n'
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T db \
  pg_dump -Fc --no-owner --no-privileges -U "$POSTGRES_USER" "$POSTGRES_DB" \
  > "$STAGE/database.dump"
test -s "$STAGE/database.dump"

cp --preserve=mode,timestamps "$ENV_FILE" "$STAGE/release/.env.production"
cp --preserve=mode,timestamps "$COMPOSE_FILE" "$STAGE/release/compose.production.yml"
[[ -f "$APP_DIR/releases/current.env" ]] && cp "$APP_DIR/releases/current.env" "$STAGE/release/current.env"
[[ -f "$APP_DIR/releases/previous.env" ]] && cp "$APP_DIR/releases/previous.env" "$STAGE/release/previous.env"

cat > "$STAGE/manifest.json" <<JSON
{
  "application": "Holy Life",
  "createdAt": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "hostname": "$(hostname -f 2>/dev/null || hostname)",
  "database": "$POSTGRES_DB",
  "release": "$(awk -F= '$1=="RELEASE_SHA"{print $2}' "$APP_DIR/releases/current.env" 2>/dev/null || true)"
}
JSON

if ! restic snapshots --json >/dev/null 2>&1; then
  printf '[backup] Initializing encrypted restic repository...\n'
  restic init
fi

printf '[backup] Uploading encrypted snapshot to off-site object storage...\n'
(
  cd "$STAGE"
  restic backup . \
    --tag holy-life \
    --tag database \
    --host "$(hostname -s)" \
    --exclude-caches
)

restic forget \
  --tag holy-life \
  --keep-daily "${RESTIC_KEEP_DAILY:-7}" \
  --keep-weekly "${RESTIC_KEEP_WEEKLY:-4}" \
  --keep-monthly "${RESTIC_KEEP_MONTHLY:-6}"
if [[ "$(date -u +%u)" == "7" ]]; then
  restic prune
fi

date -u +%Y-%m-%dT%H:%M:%SZ > "$SUCCESS_FILE"
chmod 600 "$SUCCESS_FILE"
printf '[backup] Off-site backup completed at %s.\n' "$(cat "$SUCCESS_FILE")"
