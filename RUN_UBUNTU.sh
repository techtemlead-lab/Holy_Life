#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

if ! command -v docker >/dev/null 2>&1; then
  echo "ERROR: Docker is required. Install Docker Engine/Desktop first." >&2
  exit 1
fi

if ! docker compose version >/dev/null 2>&1; then
  echo "ERROR: Docker Compose v2 is required." >&2
  exit 1
fi

chmod +x scripts/ensure-env.sh
./scripts/ensure-env.sh

echo "Building and starting Holy Life Phase 0+1+2..."
docker compose up --build -d --remove-orphans

container_id="$(docker compose ps -q app)"
if [[ -z "$container_id" ]]; then
  docker compose logs --tail=200
  echo "ERROR: App container was not created." >&2
  exit 1
fi

for _ in $(seq 1 120); do
  status="$(docker inspect --format='{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$container_id" 2>/dev/null || true)"
  if [[ "$status" == "healthy" ]]; then
    owner_email="$(grep '^INITIAL_SUPER_ADMIN_EMAIL=' .env | cut -d= -f2-)"
    owner_password="$(grep '^INITIAL_SUPER_ADMIN_PASSWORD=' .env | cut -d= -f2-)"
    member_email="$(grep '^INITIAL_MEMBER_EMAIL=' .env | cut -d= -f2-)"
    member_password="$(grep '^INITIAL_MEMBER_PASSWORD=' .env | cut -d= -f2-)"
    echo
    echo "Holy Life is ready: http://localhost:3000"
    echo "Health check:       http://localhost:3000/api/health"
    echo
    echo "Development Super Admin"
    echo "  Email:    $owner_email"
    echo "  Password: $owner_password"
    echo
    echo "Development Member"
    echo "  Email:    $member_email"
    echo "  Password: $member_password"
    echo
    echo "Keep .env private and replace these credentials before production."
    echo "Verification/reset codes in local log mode: docker compose logs -f app"
    echo "Stop later with: ./STOP_UBUNTU.sh"
    exit 0
  fi
  if [[ "$status" == "unhealthy" || "$status" == "exited" ]]; then
    break
  fi
  sleep 2
done

docker compose logs --tail=300
echo "ERROR: Holy Life did not become healthy." >&2
exit 1
