param(
    [string]$VpsHost = "198.54.121.88",
    [int]$SshPort = 22,
    [string]$Domain = "holylife.techteamlead.com",
    [string]$KeyPath = "$HOME\.ssh\holy_life_deploy_ed25519",
    [string]$ProjectPath = "G:\Current Project\Development\Holy Life Project\Holy Life Main\holy-life-phase-0-1-2"
)

$ErrorActionPreference = "Stop"
$NewOwnerEmail = "shaonk640@gmail.com"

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

if (-not (Test-Path -LiteralPath $KeyPath -PathType Leaf)) { throw "Deploy SSH key not found: $KeyPath" }
if (-not (Test-Path -LiteralPath $ProjectPath -PathType Container)) { throw "Project path not found: $ProjectPath" }

$RemoteScript = @'
set -Eeuo pipefail
cd /opt/holy-life
ENV_FILE=.env.production
COMPOSE_FILE=compose.production.yml
NEW_EMAIL="__NEW_OWNER_EMAIL__"

POSTGRES_USER="$(python3 deploy/read-dotenv.py "$ENV_FILE" POSTGRES_USER holy_life_app)"
POSTGRES_DB="$(python3 deploy/read-dotenv.py "$ENV_FILE" POSTGRES_DB holy_life)"

cat >/tmp/holy-life-owner-email.sql <<SQL
BEGIN;
DO \$\$
DECLARE
  owner_count integer;
BEGIN
  SELECT COUNT(*) INTO owner_count FROM "User" WHERE "isSuperAdmin"=true;
  IF owner_count <> 1 THEN
    RAISE EXCEPTION 'Expected exactly one Super Admin, found %', owner_count;
  END IF;
  IF EXISTS (SELECT 1 FROM "User" WHERE lower("email")=lower('${NEW_EMAIL}') AND "isSuperAdmin"=false) THEN
    RAISE EXCEPTION 'Target owner email already belongs to a non-super-admin account';
  END IF;
END
\$\$;
UPDATE "User"
SET "email"='${NEW_EMAIL}',
    "emailVerifiedAt"=COALESCE("emailVerifiedAt", NOW()),
    "sessionVersion"="sessionVersion" + 1,
    "updatedAt"=NOW()
WHERE "isSuperAdmin"=true;
UPDATE "Session"
SET "revokedAt"=COALESCE("revokedAt", NOW())
WHERE "userId" IN (SELECT "id" FROM "User" WHERE "isSuperAdmin"=true)
  AND "revokedAt" IS NULL;
COMMIT;
SQL

docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T db \
  psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
  < /tmp/holy-life-owner-email.sql
rm -f /tmp/holy-life-owner-email.sql

python3 - "$ENV_FILE" "$NEW_EMAIL" <<'PY'
import os, sys, tempfile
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

docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" up -d --no-deps --force-recreate --wait app

[[ "$(python3 deploy/read-dotenv.py "$ENV_FILE" SMTP_USER '')" == "techtemlead@gmail.com" ]]
[[ "$(python3 deploy/read-dotenv.py "$ENV_FILE" INITIAL_SUPER_ADMIN_EMAIL '')" == "$NEW_EMAIL" ]]
curl --fail --silent --show-error --max-time 20 "https://__DOMAIN__/api/health" >/dev/null

echo "OWNER_EMAIL_UPDATE_OK"
echo "Verification sender remains: Holy Life <techtemlead@gmail.com>"
echo "Super Admin login email: $NEW_EMAIL"
'@
$RemoteScript = $RemoteScript.Replace("__NEW_OWNER_EMAIL__", $NewOwnerEmail).Replace("__DOMAIN__", $Domain)

$RemoteScript | ssh.exe -i $KeyPath -p $SshPort "holydeploy@$VpsHost" "bash -s"
if ($LASTEXITCODE -ne 0) { throw "Remote owner email update failed." }

Set-DotEnvValue -Path (Join-Path $ProjectPath ".env") -Key "INITIAL_SUPER_ADMIN_EMAIL" -Value $NewOwnerEmail
Write-Host "Owner login email updated to $NewOwnerEmail." -ForegroundColor Green
Write-Host "Gmail verification sender remains Holy Life <techtemlead@gmail.com>." -ForegroundColor Green
Write-Host "Existing Super Admin sessions were revoked so the new login identity is used immediately." -ForegroundColor Yellow
