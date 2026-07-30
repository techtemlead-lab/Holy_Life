#!/usr/bin/env bash
set -Eeuo pipefail

APP_DIR="${APP_DIR:-/opt/holy-life}"
ENV_FILE="$APP_DIR/.env.production"
COMPOSE_FILE="$APP_DIR/compose.production.yml"
DOTENV_READER="$APP_DIR/deploy/read-dotenv.py"
PREVIOUS_STATE="$APP_DIR/releases/previous.env"

test -f "$ENV_FILE"
test -f "$COMPOSE_FILE"
test -f "$DOTENV_READER"
test -f "$PREVIOUS_STATE"

HOLY_LIFE_IMAGE="$(python3 "$DOTENV_READER" "$PREVIOUS_STATE" HOLY_LIFE_IMAGE)"
HOLY_LIFE_MIGRATOR_IMAGE="$(python3 "$DOTENV_READER" "$PREVIOUS_STATE" HOLY_LIFE_MIGRATOR_IMAGE)"
RELEASE_SHA="$(python3 "$DOTENV_READER" "$PREVIOUS_STATE" RELEASE_SHA previous-release)"
APP_BIND_PORT="$(python3 "$DOTENV_READER" "$ENV_FILE" APP_BIND_PORT 3100)"

python3 - "$ENV_FILE" "$HOLY_LIFE_IMAGE" "$HOLY_LIFE_MIGRATOR_IMAGE" <<'PY'
from pathlib import Path
import sys

path = Path(sys.argv[1])
updates = {"HOLY_LIFE_IMAGE": sys.argv[2], "HOLY_LIFE_MIGRATOR_IMAGE": sys.argv[3]}
lines = path.read_text(encoding="utf-8").splitlines()
out = []
for line in lines:
    key = line.split("=", 1)[0].strip() if "=" in line else ""
    out.append(f"{key}={updates[key]}" if key in updates else line)
path.write_text("\n".join(out) + "\n", encoding="utf-8")
PY

docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" pull app
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" up -d --no-deps app
"$APP_DIR/deploy/health-check.sh" "http://127.0.0.1:${APP_BIND_PORT}/api/health"
echo "Rollback completed to ${RELEASE_SHA}."
