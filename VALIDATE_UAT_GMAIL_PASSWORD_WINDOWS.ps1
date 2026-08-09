param(
    [string]$ProjectPath = "G:\Current Project\Development\Holy Life Project\Holy Life Main\holy-life-phase-0-1-2"
)

$ErrorActionPreference = "Stop"

function Require-File([string]$RelativePath) {
    $Path = Join-Path $ProjectPath $RelativePath
    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) { throw "Missing UAT auth file: $RelativePath" }
    return $Path
}
function Require-Literal([string]$RelativePath, [string]$Literal) {
    $Text = [IO.File]::ReadAllText((Require-File $RelativePath))
    if (-not $Text.Contains($Literal)) { throw "$RelativePath is missing required text: $Literal" }
}
function Reject-Literal([string]$RelativePath, [string]$Literal) {
    $Text = [IO.File]::ReadAllText((Require-File $RelativePath))
    if ($Text.Contains($Literal)) { throw "$RelativePath still contains disallowed text: $Literal" }
}

if (-not (Test-Path -LiteralPath $ProjectPath -PathType Container)) { throw "Project path not found: $ProjectPath" }
$ProjectPath = (Resolve-Path -LiteralPath $ProjectPath).Path
Set-Location -LiteralPath $ProjectPath

foreach ($File in @(
    "src\components\auth\password-input.tsx",
    "src\lib\auth\delivery.ts",
    "setup\CONFIGURE_UAT_GMAIL_AND_IDENTITY_WINDOWS.ps1",
    "setup\RUN_UAT_GMAIL_PASSWORD_WINDOWS.ps1",
    "tests\password-validation.test.ts"
)) { Require-File $File | Out-Null }

Require-Literal "package.json" '"version": "0.15.1"'
Require-Literal "package.json" '"nodemailer": "9.0.3"'
Require-Literal "src\lib\auth\normalize.ts" 'value.length < 6'
Require-Literal "src\lib\auth\normalize.ts" 'Password must be at least 6 characters.'
Reject-Literal "src\lib\auth\normalize.ts" 'at least 12 characters'
Require-Literal "src\components\auth\password-input.tsx" 'name={visible ? "eye-off" : "eye"}'
Require-Literal "src\components\auth\auth-shell.tsx" 'Use at least 6 characters with uppercase, lowercase, and a number.'
Require-Literal "src\app\register\page.tsx" '<PasswordInput autoComplete="new-password" label="Password" name="password" />'
Require-Literal "src\app\register\page.tsx" '<PasswordInput autoComplete="new-password" label="Confirm password" name="confirmPassword" />'
Require-Literal "src\app\login\page.tsx" '<PasswordInput autoComplete="current-password" label="Password" name="password"'
Require-Literal "src\lib\auth\delivery.ts" 'authConfig.deliveryMode === "smtp"'
Require-Literal "src\lib\auth\delivery.ts" 'nodemailer.createTransport'
Require-Literal "src\lib\auth\delivery.ts" 'Verify your Holy Life account'
Require-Literal "src\lib\auth\delivery.ts" 'Complete Healthcare, Shopping &amp; Learning Platform'
Require-Literal "src\lib\auth\config.ts" 'smtpPassword: process.env.SMTP_PASSWORD'
Require-Literal "compose.production.yml" 'SMTP_PASSWORD: ${SMTP_PASSWORD:-}'
Require-Literal ".env.production.example" 'SMTP_USER=techtemlead@gmail.com'
Require-Literal "src\lib\cms\defaults.ts" 'supportEmail: "techtemlead@gmail.com"'
Require-Literal "src\lib\cms\defaults.ts" 'supportPhone: "+8801790789691"'
Require-Literal "src\lib\launch\queries.ts" 'authConfig.deliveryMode === "smtp"'
Require-Literal "setup\CONFIGURE_UAT_GMAIL_AND_IDENTITY_WINDOWS.ps1" 'Read-Host "Enter Gmail App Password for $SenderEmail (hidden)" -AsSecureString'
Require-Literal "setup\CONFIGURE_UAT_GMAIL_AND_IDENTITY_WINDOWS.ps1" 'smtp.login(updates["SMTP_USER"], updates["SMTP_PASSWORD"])'

$AppText = ((Get-ChildItem -LiteralPath (Join-Path $ProjectPath "src\app") -Recurse -Filter *.tsx) | ForEach-Object { [IO.File]::ReadAllText($_.FullName) }) -join "`n"
if ($AppText.Contains('minLength={12}')) { throw "An auth page still requires minLength=12." }

Get-Content -LiteralPath (Require-File "package.json") -Raw | ConvertFrom-Json | Out-Null

$Python = Get-Command python -ErrorAction SilentlyContinue
if ($Python) {
    & python scripts/migration-safety-scan.py prisma/migrations
    if ($LASTEXITCODE -ne 0) { throw "Migration safety scan failed." }
    & python scripts/secret-scan.py .
    if ($LASTEXITCODE -ne 0) { throw "Secret scan failed." }
}

if (Test-Path -LiteralPath (Join-Path $ProjectPath "node_modules") -PathType Container) {
    npm run db:generate
    if ($LASTEXITCODE -ne 0) { throw "Prisma generate failed." }
    npm run typecheck
    if ($LASTEXITCODE -ne 0) { throw "Typecheck failed." }
    npm run test
    if ($LASTEXITCODE -ne 0) { throw "Tests failed." }
} else {
    Write-Host "Local node_modules is absent; GitHub Actions will run install, Prisma, lint, typecheck, tests and build." -ForegroundColor Yellow
}

git diff --check
if ($LASTEXITCODE -ne 0) { throw "git diff whitespace validation failed." }
Write-Host "UAT GMAIL + PASSWORD STATIC VALIDATION PASSED" -ForegroundColor Green
