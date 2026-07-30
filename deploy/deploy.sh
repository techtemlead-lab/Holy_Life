#!/usr/bin/env bash
set -Eeuo pipefail

APP_DIR="${APP_DIR:-/opt/holy-life}"
ENV_FILE="$APP_DIR/.env.production"
COMPOSE_FILE="$APP_DIR/compose.production.yml"
DOTENV_READER="$APP_DIR/deploy/read-dotenv.py"
NEW_APP_IMAGE="${1:?Application image is required}"
NEW_MIGRATOR_IMAGE="${2:?Migrator image is required}"
RELEASE_SHA="${3:-unknown}"
STATE_DIR="$APP_DIR/releases"
CURRENT_STATE="$STATE_DIR/current.env"
PREVIOUS_STATE="$STATE_DIR/previous.env"

mkdir -p "$STATE_DIR" "$APP_DIR/backups"
chmod 700 "$STATE_DIR" "$APP_DIR/backups"
test -f "$ENV_FILE"
test -f "$COMPOSE_FILE"
test -f "$DOTENV_READER"

if [[ -f "$CURRENT_STATE" ]]; then
  cp "$CURRENT_STATE" "$PREVIOUS_STATE"
fi

"$APP_DIR/deploy/backup-database.sh"

python3 - "$ENV_FILE" "$NEW_APP_IMAGE" "$NEW_MIGRATOR_IMAGE" <<'PY'
from pathlib import Path
import sys

path = Path(sys.argv[1])
updates = {"HOLY_LIFE_IMAGE": sys.argv[2], "HOLY_LIFE_MIGRATOR_IMAGE": sys.argv[3]}
lines = path.read_text(encoding="utf-8").splitlines()
seen = set()
out = []
for line in lines:
    key = line.split("=", 1)[0].strip() if "=" in line else ""
    if key in updates:
        out.append(f"{key}={updates[key]}")
        seen.add(key)
    else:
        out.append(line)
for key, value in updates.items():
    if key not in seen:
        out.append(f"{key}={value}")
path.write_text("\n".join(out) + "\n", encoding="utf-8")
PY

APP_BIND_PORT="$(python3 "$DOTENV_READER" "$ENV_FILE" APP_BIND_PORT 3100)"

docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" pull db app migrate
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" up -d db
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" run --rm migrate
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" up -d --no-deps app

if "$APP_DIR/deploy/health-check.sh" "http://127.0.0.1:${APP_BIND_PORT}/api/health"; then
  cat > "$CURRENT_STATE" <<STATE
HOLY_LIFE_IMAGE=$NEW_APP_IMAGE
HOLY_LIFE_MIGRATOR_IMAGE=$NEW_MIGRATOR_IMAGE
RELEASE_SHA=$RELEASE_SHA
DEPLOYED_AT=$(date -u +%Y-%m-%dT%H:%M:%SZ)
STATE
  docker image prune -f >/dev/null 2>&1 || true
  echo "Deployment completed: $RELEASE_SHA"
  exit 0
fi

"$APP_DIR/deploy/rollback.sh"
exit 1
