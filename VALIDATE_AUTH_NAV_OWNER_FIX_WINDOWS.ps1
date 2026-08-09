param(
    [string]$ProjectPath = "G:\Current Project\Development\Holy Life Project\Holy Life Main\holy-life-phase-0-1-2"
)

$ErrorActionPreference = "Stop"
if (-not (Test-Path -LiteralPath $ProjectPath -PathType Container)) { throw "Project path not found: $ProjectPath" }
Set-Location -LiteralPath $ProjectPath

$Required = @(
    "src/components/auth/auth-redirect-form.tsx",
    "src/app/register/page.tsx",
    "src/app/login/page.tsx",
    "src/app/verify/page.tsx",
    "src/app/forgot-password/page.tsx",
    "src/app/reset-password/page.tsx",
    "src/app/admin-invitation/page.tsx",
    "src/components/layout/public-shell.tsx",
    "setup/UPDATE_UAT_OWNER_EMAIL_WINDOWS.ps1",
    "setup/RUN_AUTH_NAV_OWNER_FIX_WINDOWS.ps1",
    "tests/auth-navigation.test.ts"
)
foreach ($Path in $Required) {
    if (-not (Test-Path -LiteralPath (Join-Path $ProjectPath $Path) -PathType Leaf)) { throw "Required file missing: $Path" }
}

$RedirectSource = Get-Content -LiteralPath (Join-Path $ProjectPath "src/components/auth/auth-redirect-form.tsx") -Raw
if ($RedirectSource -notmatch 'router\.replace') { throw "Client redirect form is missing router.replace()." }
if ($RedirectSource -notmatch 'router\.refresh') { throw "Client redirect form is missing router.refresh()." }
if ($RedirectSource -notmatch 'credentials:\s*"same-origin"') { throw "Client redirect form must preserve auth cookies." }

$PublicSource = Get-Content -LiteralPath (Join-Path $ProjectPath "src/components/layout/public-shell.tsx") -Raw
if ($PublicSource -notmatch 'My account') { throw "Public signed-in account control is missing." }
if ($PublicSource -notmatch 'getCurrentSession') { throw "Public header is not session-aware." }

$ConfigSource = Get-Content -LiteralPath (Join-Path $ProjectPath "setup/CONFIGURE_UAT_GMAIL_AND_IDENTITY_WINDOWS.ps1") -Raw
if ($ConfigSource -notmatch '\$SenderEmail = "techtemlead@gmail\.com"') { throw "Expected Gmail sender changed unexpectedly." }
if ($ConfigSource -notmatch '\$OwnerEmail = "shaonk640@gmail\.com"') { throw "Expected owner login email is missing." }

if (Test-Path -LiteralPath (Join-Path $ProjectPath "scripts/secret-scan.py")) {
    python scripts/secret-scan.py .
    if ($LASTEXITCODE -ne 0) { throw "Secret scan failed." }
}

Write-Host "AUTH NAVIGATION + OWNER EMAIL STATIC VALIDATION PASSED" -ForegroundColor Green
