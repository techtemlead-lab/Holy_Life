param(
    [string] $VpsHost = "198.54.121.88",
    [int] $SshPort = 22,
    [string] $Domain = "holylife.techteamlead.com",
    [string] $KeyPath = "$HOME\.ssh\holy_life_deploy_ed25519",
    [string] $ProjectPath = "G:\Current Project\Development\Holy Life Project\Holy Life Main\holy-life-phase-0-1-2"
)

$ErrorActionPreference = "Stop"
$SenderEmail = "techtemlead@gmail.com"
$OwnerName = "Dr. Kawsar Ahmed"
$OwnerEmail = "techtemlead@gmail.com"
$BrandName = "Holy Life"
$Tagline = "Complete Healthcare, Shopping & Learning Platform"
$SupportEmail = "techtemlead@gmail.com"
$SupportPhone = "+8801790789691"
$Address = "Rangpur, Bangladesh"
$Hours = "Every day, 8:00 AM - 10:00 PM"

function ConvertFrom-SecureStringToPlain([Security.SecureString] $Value) {
    $Pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Value)
    try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($Pointer) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($Pointer) }
}

function Set-DotEnvValues {
    param([string] $Path, [hashtable] $Updates)
    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) { return }
    $Lines = [System.Collections.Generic.List[string]]::new()
    foreach ($Line in (Get-Content -LiteralPath $Path)) { $Lines.Add($Line) }
    foreach ($Key in $Updates.Keys) {
        $Value = [string]$Updates[$Key]
        $Escaped = $Value.Replace("\", "\\").Replace('"', '\"').Replace("`r", "\r").Replace("`n", "\n")
        $Replacement = "$Key=`"$Escaped`""
        $Found = $false
        for ($Index = 0; $Index -lt $Lines.Count; $Index++) {
            if ($Lines[$Index] -match "^$([Regex]::Escape($Key))=") {
                $Lines[$Index] = $Replacement
                $Found = $true
                break
            }
        }
        if (-not $Found) { $Lines.Add($Replacement) }
    }
    [IO.File]::WriteAllLines($Path, $Lines, [Text.UTF8Encoding]::new($false))
}

if (-not (Test-Path -LiteralPath $KeyPath -PathType Leaf)) { throw "Deploy SSH key not found: $KeyPath" }
if (-not (Test-Path -LiteralPath $ProjectPath -PathType Container)) { throw "Project path not found: $ProjectPath" }

$SecureAppPassword = Read-Host "Enter Gmail App Password for $SenderEmail (hidden)" -AsSecureString
$AppPassword = (ConvertFrom-SecureStringToPlain $SecureAppPassword).Replace(" ", "")
if ([string]::IsNullOrWhiteSpace($AppPassword)) { throw "Gmail App Password is required." }

$EnvUpdates = @{
    AUTH_DELIVERY_MODE = "smtp"
    SMTP_HOST = "smtp.gmail.com"
    SMTP_PORT = "587"
    SMTP_SECURE = "false"
    SMTP_USER = $SenderEmail
    SMTP_PASSWORD = $AppPassword
    SMTP_FROM_NAME = $BrandName
    SMTP_FROM_EMAIL = $SenderEmail
    SMTP_REPLY_TO = $SupportEmail
    INITIAL_SUPER_ADMIN_NAME = $OwnerName
    INITIAL_SUPER_ADMIN_EMAIL = $OwnerEmail
}

$Payload = @{
    env = $EnvUpdates
    branding = @{
        name = $BrandName
        tagline = $Tagline
        supportEmail = $SupportEmail
        supportPhone = $SupportPhone
        address = $Address
        hours = $Hours
    }
    owner = @{
        name = $OwnerName
        email = $OwnerEmail
    }
} | ConvertTo-Json -Compress -Depth 6
$PayloadB64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($Payload))

$RemoteScript = @'
set -Eeuo pipefail
cd /opt/holy-life
ENV_FILE=.env.production
COMPOSE_FILE=compose.production.yml
export HOLY_PAYLOAD_B64="__PAYLOAD_B64__"

python3 - <<'PY'
import base64, json, os, tempfile
from pathlib import Path

payload = json.loads(base64.b64decode(os.environ["HOLY_PAYLOAD_B64"]).decode("utf-8"))
updates = payload["env"]

# Verify the supplied Gmail App Password and outbound SMTP connectivity before changing server config.
import smtplib, ssl
with smtplib.SMTP(updates["SMTP_HOST"], int(updates["SMTP_PORT"]), timeout=20) as smtp:
    smtp.ehlo()
    smtp.starttls(context=ssl.create_default_context())
    smtp.ehlo()
    smtp.login(updates["SMTP_USER"], updates["SMTP_PASSWORD"])

path = Path("/opt/holy-life/.env.production")
if not path.is_file():
    raise SystemExit("Missing /opt/holy-life/.env.production")

lines = path.read_text(encoding="utf-8").splitlines()
out = []
seen = set()
for line in lines:
    if not line or line.lstrip().startswith("#") or "=" not in line:
        out.append(line)
        continue
    key = line.split("=", 1)[0]
    if key in updates:
        value = str(updates[key]).replace("\\", "\\\\").replace('"', '\\"').replace("\r", "\\r").replace("\n", "\\n")
        out.append(f'{key}="{value}"')
        seen.add(key)
    else:
        out.append(line)
for key, raw in updates.items():
    if key in seen:
        continue
    value = str(raw).replace("\\", "\\\\").replace('"', '\\"').replace("\r", "\\r").replace("\n", "\\n")
    out.append(f'{key}="{value}"')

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

Path("/tmp/holy-life-uat-public.json").write_text(
    json.dumps({"branding": payload["branding"], "owner": payload["owner"]}),
    encoding="utf-8",
)
os.chmod("/tmp/holy-life-uat-public.json", 0o600)
PY

chmod 600 "$ENV_FILE"

docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" up -d --no-deps --force-recreate --wait app

POSTGRES_USER="$(python3 deploy/read-dotenv.py "$ENV_FILE" POSTGRES_USER holy_life_app)"
POSTGRES_DB="$(python3 deploy/read-dotenv.py "$ENV_FILE" POSTGRES_DB holy_life)"

python3 - <<'PY' > /tmp/holy-life-uat-public.sql
import json
from pathlib import Path

payload = json.loads(Path("/tmp/holy-life-uat-public.json").read_text(encoding="utf-8"))
branding = payload["branding"]
owner = payload["owner"]

def q(value: str) -> str:
    return value.replace("'", "''")

branding_json = q(json.dumps(branding, ensure_ascii=False))
name = q(owner["name"])
email = q(owner["email"])
support_email = q(branding["supportEmail"])
support_phone = q(branding["supportPhone"])
address = q(branding["address"])
hours = q(branding["hours"])

print("BEGIN;")
print(f'''INSERT INTO "SystemSetting" ("id","key","value","isSecret","createdAt","updatedAt") VALUES ('uat-branding','website.branding','{branding_json}'::jsonb,false,NOW(),NOW()) ON CONFLICT ("key") DO UPDATE SET "value"=EXCLUDED."value", "updatedAt"=NOW();''')
print(f'''DO $$ BEGIN IF EXISTS (SELECT 1 FROM "User" WHERE "email"='{email}' AND "isSuperAdmin"=false) THEN RAISE EXCEPTION 'Target owner email already belongs to a non-super-admin account'; END IF; END $$;''')
print(f'''UPDATE "User" SET "name"='{name}', "email"='{email}', "emailVerifiedAt"=COALESCE("emailVerifiedAt",NOW()), "updatedAt"=NOW() WHERE "isSuperAdmin"=true AND ("email"='{email}' OR "email"='admin@gmail.com' OR "email"='owner@holylife.local');''')
print(f'''UPDATE "WebsiteSection" ws SET "content"=jsonb_set(jsonb_set(jsonb_set(jsonb_set(ws."content"::jsonb, '{{email}}', to_jsonb('{support_email}'::text), true), '{{phone}}', to_jsonb('{support_phone}'::text), true), '{{address}}', to_jsonb('{address}'::text), true), '{{hours}}', to_jsonb('{hours}'::text), true), "updatedAt"=NOW() FROM "WebsitePage" wp WHERE ws."pageId"=wp."id" AND wp."slug"='contact' AND ws."key"='contact';''')
print("COMMIT;")
PY

docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T db \
  psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
  < /tmp/holy-life-uat-public.sql
rm -f /tmp/holy-life-uat-public.sql /tmp/holy-life-uat-public.json

[[ "$(python3 deploy/read-dotenv.py "$ENV_FILE" AUTH_DELIVERY_MODE disabled)" == "smtp" ]]
[[ "$(python3 deploy/read-dotenv.py "$ENV_FILE" SMTP_USER '')" == "techtemlead@gmail.com" ]]

curl --fail --silent --show-error --max-time 20 "https://__DOMAIN__/api/health" >/dev/null

echo "UAT_GMAIL_IDENTITY_CONFIGURATION_OK"
'@
$RemoteScript = $RemoteScript.Replace("__PAYLOAD_B64__", $PayloadB64).Replace("__DOMAIN__", $Domain)

try {
    $RemoteScript | ssh.exe -i $KeyPath -p $SshPort "holydeploy@$VpsHost" "bash -s"
    if ($LASTEXITCODE -ne 0) { throw "Remote Gmail/identity configuration failed." }

    Set-DotEnvValues -Path (Join-Path $ProjectPath ".env") -Updates $EnvUpdates
    Write-Host "Local .env updated when present." -ForegroundColor Green
}
finally {
    $AppPassword = $null
    $Payload = $null
    $PayloadB64 = $null
    $RemoteScript = $null
}

Write-Host "Gmail SMTP + Holy Life UAT identity configuration applied." -ForegroundColor Green
Write-Host "Sender: Holy Life <$SenderEmail>"
Write-Host "Owner login email: $OwnerEmail"
Write-Host "Support: $SupportEmail | $SupportPhone"
Write-Host "Next: register a new email account and confirm the 6-digit code arrives in Gmail." -ForegroundColor Cyan
