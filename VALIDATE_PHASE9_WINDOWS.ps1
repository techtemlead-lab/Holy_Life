param(
    [Parameter(Mandatory = $false)]
    [string]$ProjectPath = "G:\Current Project\Development\Holy Life Project\Holy Life Main\holy-life-phase-0-1-2"
)

$ErrorActionPreference = "Stop"

function Require-File {
    param([Parameter(Mandatory = $true)][string]$RelativePath)

    $Path = Join-Path $ProjectPath $RelativePath
    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) {
        throw "Phase 9 file is missing: $RelativePath"
    }
    return $Path
}

function Require-Literal {
    param(
        [Parameter(Mandatory = $true)][string]$RelativePath,
        [Parameter(Mandatory = $true)][string]$Literal
    )

    $Path = Require-File $RelativePath
    $Text = [System.IO.File]::ReadAllText($Path)
    if (-not $Text.Contains($Literal)) {
        throw "Phase 9 validation failed: $RelativePath is missing '$Literal'."
    }
}

if (-not (Test-Path -LiteralPath $ProjectPath -PathType Container)) {
    throw "Project path not found: $ProjectPath"
}

$ProjectPath = (Resolve-Path -LiteralPath $ProjectPath).Path
Set-Location $ProjectPath

$RequiredFiles = @(
    "prisma\migrations\20260808191500_phase9_manual_finance_reporting\migration.sql",
    "src\lib\finance\api.ts",
    "src\lib\finance\queries.ts",
    "src\lib\finance\service.ts",
    "src\lib\finance\status.ts",
    "src\lib\finance\validation.ts",
    "src\app\dashboard\payments\page.tsx",
    "src\app\api\dashboard\payments\submit\route.ts",
    "src\app\api\commerce\checkout\route.ts",
    "src\app\api\admin\healthcare\appointments\[appointmentId]\payment\route.ts",
    "src\app\api\admin\commerce\orders\[orderId]\payment\route.ts",
    "src\app\api\admin\commerce\refunds\[refundId]\route.ts",
    "src\app\admin\finance\payments\page.tsx",
    "src\app\admin\finance\transactions\page.tsx",
    "src\app\admin\reports\page.tsx",
    "src\app\admin\notifications\page.tsx",
    "src\app\api\admin\finance\payments\record\route.ts",
    "src\app\api\admin\finance\transactions\[transactionId]\review\route.ts",
    "src\app\api\admin\notifications\send\route.ts",
    "src\app\api\admin\reports\finance.csv\route.ts",
    "tests\finance-status.test.ts",
    "tests\finance-validation.test.ts",
    "docs\PHASE_9_MANUAL_FINANCE_REPORTING.md",
    "setup\RUN_PHASE9_WINDOWS.ps1"
)

foreach ($RelativePath in $RequiredFiles) {
    Require-File $RelativePath | Out-Null
}

Require-Literal "prisma\schema.prisma" "enum PaymentDomain"
Require-Literal "prisma\schema.prisma" "enum ManualPaymentMethod"
Require-Literal "prisma\schema.prisma" "model PaymentAccount"
Require-Literal "prisma\schema.prisma" "model PaymentTransaction"
Require-Literal "prisma\migrations\20260808191500_phase9_manual_finance_reporting\migration.sql" 'CREATE TABLE "PaymentAccount"'
Require-Literal "prisma\migrations\20260808191500_phase9_manual_finance_reporting\migration.sql" 'CREATE TABLE "PaymentTransaction"'
Require-Literal "prisma\migrations\20260808191500_phase9_manual_finance_reporting\migration.sql" 'Imported from the pre-Phase 9 manual checkout reference.'
Require-Literal "src\lib\finance\status.ts" '.replace(/\b\w/g'
Require-Literal "src\lib\finance\service.ts" "Prisma.TransactionIsolationLevel.Serializable"
Require-Literal "src\lib\finance\service.ts" 'error.code === "P2034"'
Require-Literal "src\app\api\commerce\checkout\route.ts" "submitManualPayment"
Require-Literal "src\app\api\admin\healthcare\appointments\[appointmentId]\payment\route.ts" "Direct appointment payment-status changes are disabled."
Require-Literal "src\app\api\admin\commerce\orders\[orderId]\payment\route.ts" "Direct order payment-status changes are disabled."
Require-Literal "src\app\api\admin\commerce\refunds\[refundId]\route.ts" "recordVerifiedTransactionInTransaction"
Require-Literal "src\app\api\admin\commerce\refunds\[refundId]\route.ts" "Prisma.TransactionIsolationLevel.Serializable"
Require-Literal "src\lib\finance\validation.ts" '"BKASH"'
Require-Literal "src\lib\finance\validation.ts" '"NAGAD"'
Require-Literal "src\lib\finance\validation.ts" '"ROCKET"'
Require-Literal "src\lib\finance\validation.ts" '"BANK_TRANSFER"'
Require-Literal "src\config\navigation.ts" 'id: "admin-finance"'
Require-Literal "src\config\navigation.ts" 'id: "admin-notifications"'
Require-Literal "src\lib\rbac\catalog.ts" 'permission("SYSTEM", "finance", "payment", "verify",'
Require-Literal "src\lib\rbac\catalog.ts" 'code: "FINANCE_MANAGER"'
Require-Literal "package.json" '"version": "0.10.0"'
Require-Literal "package.json" '"test:finance"'
Require-Literal "docs\PHASE_9_MANUAL_FINANCE_REPORTING.md" "local/manual only"
Require-Literal "docs\PHASE_9_MANUAL_FINANCE_REPORTING.md" "External email, SMS, push, webhooks, and gateway callbacks remain disabled."

$WriteRoutes = @(
    "src\app\api\dashboard\payments\submit\route.ts",
    "src\app\api\commerce\checkout\route.ts",
    "src\app\api\admin\finance\payments\record\route.ts",
    "src\app\api\admin\finance\transactions\[transactionId]\review\route.ts",
    "src\app\api\admin\notifications\send\route.ts",
    "src\app\api\admin\healthcare\appointments\[appointmentId]\payment\route.ts",
    "src\app\api\admin\commerce\orders\[orderId]\payment\route.ts"
)

foreach ($RelativePath in $WriteRoutes) {
    Require-Literal $RelativePath "assertSameOrigin"
    Require-Literal $RelativePath "getCurrentSession"
}

$PermissionRoutes = @(
    "src\app\api\admin\finance\payments\record\route.ts",
    "src\app\api\admin\finance\transactions\[transactionId]\review\route.ts",
    "src\app\api\admin\notifications\send\route.ts",
    "src\app\api\admin\reports\finance.csv\route.ts"
)

foreach ($RelativePath in $PermissionRoutes) {
    Require-Literal $RelativePath "hasPermission"
}

$NoExternalIntegrationFiles = @(
    "src\lib\finance\service.ts",
    "src\app\api\dashboard\payments\submit\route.ts",
    "src\app\api\admin\finance\payments\record\route.ts",
    "src\app\api\admin\notifications\send\route.ts"
)

foreach ($RelativePath in $NoExternalIntegrationFiles) {
    $Path = Require-File $RelativePath
    $Text = [System.IO.File]::ReadAllText($Path).ToLowerInvariant()
    foreach ($Forbidden in @("stripe", "sslcommerz", "sendgrid", "twilio")) {
        if ($Text.Contains($Forbidden)) {
            throw "External provider '$Forbidden' is unexpectedly referenced in $RelativePath."
        }
    }
}

foreach ($RelativePath in @("package.json", "tsconfig.json")) {
    $JsonPath = Require-File $RelativePath
    Get-Content -LiteralPath $JsonPath -Raw | ConvertFrom-Json | Out-Null
}

$Phase9SourceFiles = @()
$Phase9SourceFiles += @(Get-ChildItem -LiteralPath (Join-Path $ProjectPath "src\lib\finance") -File -Recurse)
$Phase9SourceFiles += @(Get-ChildItem -LiteralPath (Join-Path $ProjectPath "src\app\api\admin\finance") -File -Recurse)
$Phase9SourceFiles += @(Get-ChildItem -LiteralPath (Join-Path $ProjectPath "src\app\admin\finance") -File -Recurse)
$Phase9SourceFiles += @(Get-Item -LiteralPath (Join-Path $ProjectPath "src\app\api\dashboard\payments\submit\route.ts"))
$Phase9SourceFiles += @(Get-Item -LiteralPath (Join-Path $ProjectPath "src\app\api\commerce\checkout\route.ts"))
$Phase9SourceFiles += @(Get-Item -LiteralPath (Join-Path $ProjectPath "src\app\api\admin\notifications\send\route.ts"))

foreach ($File in $Phase9SourceFiles) {
    $Bytes = [System.IO.File]::ReadAllBytes($File.FullName)
    foreach ($Byte in $Bytes) {
        if ($Byte -lt 32 -and $Byte -notin @(9, 10, 13)) {
            throw "Unexpected control byte in $($File.FullName)."
        }
    }
}

if (Test-Path -LiteralPath ".git" -PathType Container) {
    git diff --check
    if ($LASTEXITCODE -ne 0) {
        throw "Phase 9 whitespace validation failed."
    }
}

$TsxPath = Join-Path $ProjectPath "node_modules\.bin\tsx.cmd"
if (Test-Path -LiteralPath $TsxPath -PathType Leaf) {
    npm run test:finance
    if ($LASTEXITCODE -ne 0) {
        throw "Phase 9 finance tests failed."
    }
}
else {
    Write-Host "Local node_modules is absent; GitHub Actions will run the complete test suite." -ForegroundColor Yellow
}

Write-Host "PHASE 9 LOCAL/MANUAL FINANCE STATIC VALIDATION PASSED" -ForegroundColor Green
