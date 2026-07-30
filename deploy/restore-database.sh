#!/usr/bin/env bash
set -Eeuo pipefail

BACKUP_FILE="${1:?Backup file is required}"
APP_DIR="${APP_DIR:-/opt/holy-life}"
ENV_FILE="$APP_DIR/.env.production"
COMPOSE_FILE="$APP_DIR/compose.production.yml"
test -s "$BACKUP_FILE"
set -a
source "$ENV_FILE"
set +a

gzip -dc "$BACKUP_FILE" | docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T db \
  psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" "$POSTGRES_DB"
echo "Database restored from $BACKUP_FILE"
