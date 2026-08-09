param(
    [string]$VpsHost = "198.54.121.88",
    [int]$SshPort = 22,
    [string]$Domain = "holylife.techteamlead.com",
    [string]$KeyPath = "$HOME\.ssh\holy_life_deploy_ed25519",
    [string]$ProjectPath = "G:\Current Project\Development\Holy Life Project\Holy Life Main\holy-life-phase-0-1-2"
)

$ErrorActionPreference = "Stop"
$NewOwnerEmail = "shaonk640@gmail.com"
$ExpectedSenderEmail = "techtemlead@gmail.com"

function Set-DotEnvValue {
    param([string]$Path, [string]$Key, [string]$Value)
    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) { return }

    $Lines = [System.Collections.Generic.List[string]]::new()
    foreach ($Line in (Get-Content -LiteralPath $Path)) { $Lines.Add($Line) }

    $Replacement = "$Key=`"$Value`""
    $Found = $false
    for ($Index = 0; $Index -lt $Lines.Count; $Index++) {
        if ($Lines[$Index] -match "^$([Regex]::Escape($Key))=") {
            $Lines[$Index] = $Replacement
            $Found = $true
            break
        }
    }
    if (-not $Found) { $Lines.Add($Replacement) }

    [IO.File]::WriteAllLines($Path, $Lines, [Text.UTF8Encoding]::new($false))
}

if (-not (Test-Path -LiteralPath $KeyPath -PathType Leaf)) {
    throw "Deploy SSH key not found: $KeyPath"
}
if (-not (Test-Path -LiteralPath $ProjectPath -PathType Container)) {
    throw "Project path not found: $ProjectPath"
}

$RemotePath = "/tmp/holy-life-owner-email-fix-$([Guid]::NewGuid().ToString('N')).sh"
$LocalTemp = Join-Path ([IO.Path]::GetTempPath()) "holy-life-owner-email-fix-$([Guid]::NewGuid().ToString('N')).sh"

$RemoteScript = @'
#!/usr/bin/env bash
set -Eeuo pipefail

cd /opt/holy-life
ENV_FILE=.env.production
COMPOSE_FILE=compose.production.yml
NEW_EMAIL="__NEW_OWNER_EMAIL__"
EXPECTED_SENDER="__EXPECTED_SENDER__"

POSTGRES_USER="$(python3 deploy/read-dotenv.py "$ENV_FILE" POSTGRES_USER holy_life_app)"
POSTGRES_DB="$(python3 deploy/read-dotenv.py "$ENV_FILE" POSTGRES_DB holy_life)"
SMTP_USER="$(python3 deploy/read-dotenv.py "$ENV_FILE" SMTP_USER '')"

if [[ "$SMTP_USER" != "$EXPECTED_SENDER" ]]; then
  echo "Expected SMTP_USER=$EXPECTED_SENDER but found '$SMTP_USER'" >&2
  exit 31
fi

echo
echo "=== CURRENT OWNER / COLLISION STATE ==="
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T db \
  psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
  -c "SELECT id,name,email,status,\"isSuperAdmin\" FROM \"User\" WHERE \"isSuperAdmin\"=true OR lower(COALESCE(email,''))=lower('$NEW_EMAIL') ORDER BY \"isSuperAdmin\" DESC, \"createdAt\" ASC;" \
  </dev/null

SQL_FILE="$(mktemp)"
trap 'rm -f "$SQL_FILE"' EXIT

cat >"$SQL_FILE" <<SQL
BEGIN;

DO \$\$
DECLARE
  owner_count integer;
  owner_id text;
  collision_id text;
BEGIN
  SELECT COUNT(*) INTO owner_count
  FROM "User"
  WHERE "isSuperAdmin"=true;

  IF owner_count <> 1 THEN
    RAISE EXCEPTION 'Expected exactly one Super Admin, found %', owner_count;
  END IF;

  SELECT id INTO owner_id
  FROM "User"
  WHERE "isSuperAdmin"=true
  LIMIT 1;

  SELECT id INTO collision_id
  FROM "User"
  WHERE lower(COALESCE("email",''))=lower('${NEW_EMAIL}')
    AND id <> owner_id
  LIMIT 1;

  IF collision_id IS NOT NULL THEN
    IF EXISTS (
      SELECT 1 FROM "User"
      WHERE id=collision_id AND "isSuperAdmin"=true
    ) THEN
      RAISE EXCEPTION 'Refusing to modify a second Super Admin account';
    END IF;

    UPDATE "Session"
    SET "revokedAt"=COALESCE("revokedAt", NOW())
    WHERE "userId"=collision_id
      AND "revokedAt" IS NULL;

    UPDATE "User"
    SET "email"=NULL,
        "status"='ARCHIVED',
        "sessionVersion"="sessionVersion" + 1,
        "updatedAt"=NOW()
    WHERE id=collision_id
      AND "isSuperAdmin"=false;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Could not safely archive the conflicting normal account';
    END IF;
  END IF;

  UPDATE "User"
  SET "email"='${NEW_EMAIL}',
      "status"='ACTIVE',
      "emailVerifiedAt"=COALESCE("emailVerifiedAt", NOW()),
      "sessionVersion"="sessionVersion" + 1,
      "updatedAt"=NOW()
  WHERE id=owner_id;

  UPDATE "Session"
  SET "revokedAt"=COALESCE("revokedAt", NOW())
  WHERE "userId"=owner_id
    AND "revokedAt" IS NULL;

  IF (SELECT COUNT(*) FROM "User" WHERE "isSuperAdmin"=true) <> 1 THEN
    RAISE EXCEPTION 'Super Admin invariant failed after update';
  END IF;

  IF (
    SELECT COUNT(*)
    FROM "User"
    WHERE lower(COALESCE("email",''))=lower('${NEW_EMAIL}')
      AND "isSuperAdmin"=true
  ) <> 1 THEN
    RAISE EXCEPTION 'Target owner email was not assigned exactly once';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM "User"
    WHERE lower(COALESCE("email",''))=lower('${NEW_EMAIL}')
      AND "isSuperAdmin"=false
  ) THEN
    RAISE EXCEPTION 'Conflicting normal account still owns target email';
  END IF;
END
\$\$;

COMMIT;
SQL

echo
echo "=== APPLY SAFE OWNER EMAIL COLLISION FIX ==="
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T db \
  psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
  < "$SQL_FILE"

python3 - "$ENV_FILE" "$NEW_EMAIL" <<'PY'
import os
import sys
import tempfile
from pathlib import Path

path = Path(sys.argv[1])
new_email = sys.argv[2]
key = "INITIAL_SUPER_ADMIN_EMAIL"

if not path.is_file():
    raise SystemExit(f"Missing {path}")

lines = path.read_text(encoding="utf-8").splitlines()
out = []
seen = False
for line in lines:
    if line.startswith(key + "="):
        out.append(f'{key}="{new_email}"')
        seen = True
    else:
        out.append(line)
if not seen:
    out.append(f'{key}="{new_email}"')

fd, temp_name = tempfile.mkstemp(prefix="holy-life-env-", dir=str(path.parent), text=True)
os.close(fd)
temp = Path(temp_name)
try:
    temp.write_text("\n".join(out) + "\n", encoding="utf-8")
    os.chmod(temp, 0o600)
    os.replace(temp, path)
finally:
    if temp.exists():
        temp.unlink()
PY

chmod 600 "$ENV_FILE"

echo
echo "=== RECREATE APP ==="
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" \
  up -d --no-deps --force-recreate --wait app

echo
echo "=== VERIFY FINAL OWNER STATE ==="
OWNER_EMAIL="$(docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T db \
  psql -At -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
  -c "SELECT COALESCE(email,'') FROM \"User\" WHERE \"isSuperAdmin\"=true;" \
  </dev/null | tr -d '\r')"

CONFLICT_COUNT="$(docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T db \
  psql -At -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
  -c "SELECT COUNT(*) FROM \"User\" WHERE lower(COALESCE(email,''))=lower('$NEW_EMAIL') AND \"isSuperAdmin\"=false;" \
  </dev/null | tr -d '\r')"

if [[ "$OWNER_EMAIL" != "$NEW_EMAIL" ]]; then
  echo "Owner email verification failed: $OWNER_EMAIL" >&2
  exit 41
fi
if [[ "$CONFLICT_COUNT" != "0" ]]; then
  echo "Target email is still owned by a normal account" >&2
  exit 42
fi
if [[ "$(python3 deploy/read-dotenv.py "$ENV_FILE" SMTP_USER '')" != "$EXPECTED_SENDER" ]]; then
  echo "SMTP sender changed unexpectedly" >&2
  exit 43
fi
if [[ "$(python3 deploy/read-dotenv.py "$ENV_FILE" INITIAL_SUPER_ADMIN_EMAIL '')" != "$NEW_EMAIL" ]]; then
  echo "INITIAL_SUPER_ADMIN_EMAIL was not updated" >&2
  exit 44
fi

curl --fail --silent --show-error --max-time 20 \
  "https://__DOMAIN__/api/health" >/dev/null

docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T db \
  psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
  -c "SELECT id,name,email,status,\"isSuperAdmin\",\"sessionVersion\" FROM \"User\" WHERE \"isSuperAdmin\"=true OR status='ARCHIVED' ORDER BY \"isSuperAdmin\" DESC, \"updatedAt\" DESC LIMIT 8;" \
  </dev/null

echo
echo "OWNER_EMAIL_UPDATE_OK"
echo "Verification sender remains: Holy Life <$EXPECTED_SENDER>"
echo "Super Admin login email: $NEW_EMAIL"
'@

$RemoteScript = $RemoteScript.
    Replace("__NEW_OWNER_EMAIL__", $NewOwnerEmail).
    Replace("__EXPECTED_SENDER__", $ExpectedSenderEmail).
    Replace("__DOMAIN__", $Domain)

try {
    [IO.File]::WriteAllText($LocalTemp, $RemoteScript, [Text.UTF8Encoding]::new($false))

    Write-Host "" 
    Write-Host "=== UPLOAD OWNER EMAIL REPAIR SCRIPT ===" -ForegroundColor Cyan
    scp.exe -q -i $KeyPath -P $SshPort $LocalTemp "holydeploy@${VpsHost}:$RemotePath"
    if ($LASTEXITCODE -ne 0) { throw "Could not upload remote owner email repair script." }

    Write-Host "" 
    Write-Host "=== RUN OWNER EMAIL REPAIR ===" -ForegroundColor Cyan
    $RemoteCommand = "chmod 700 '$RemotePath' && bash '$RemotePath'; code=`$?; rm -f '$RemotePath'; exit `$code"
    ssh.exe -i $KeyPath -p $SshPort "holydeploy@$VpsHost" $RemoteCommand
    if ($LASTEXITCODE -ne 0) { throw "Remote owner email update failed." }

    Set-DotEnvValue -Path (Join-Path $ProjectPath ".env") -Key "INITIAL_SUPER_ADMIN_EMAIL" -Value $NewOwnerEmail
}
finally {
    Remove-Item -LiteralPath $LocalTemp -Force -ErrorAction SilentlyContinue
    ssh.exe -i $KeyPath -p $SshPort "holydeploy@$VpsHost" "rm -f '$RemotePath'" 2>$null | Out-Null
}

Write-Host "" 
Write-Host "Owner login email updated to $NewOwnerEmail." -ForegroundColor Green
Write-Host "Gmail verification sender remains Holy Life <$ExpectedSenderEmail>." -ForegroundColor Green
Write-Host "Conflicting normal account, when present, is preserved as ARCHIVED with its email released." -ForegroundColor Yellow
Write-Host "Existing owner sessions were revoked so the new login identity is used immediately." -ForegroundColor Yellow
