param(
    [Parameter(Mandatory = $false)]
    [string]$ProjectPath = "G:\Current Project\Development\Holy Life Project\Holy Life Main\holy-life-phase-0-1-2"
)

$ErrorActionPreference = "Stop"

function Require-File {
    param([Parameter(Mandatory = $true)][string]$RelativePath)

    $Path = Join-Path $ProjectPath $RelativePath
    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) {
        throw "Phase 8 file is missing: $RelativePath"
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
        throw "Phase 8 validation failed: $RelativePath is missing '$Literal'."
    }
}

if (-not (Test-Path -LiteralPath $ProjectPath -PathType Container)) {
    throw "Project path not found: $ProjectPath"
}

$ProjectPath = (Resolve-Path -LiteralPath $ProjectPath).Path
Set-Location $ProjectPath

$RequiredFiles = @(
    "prisma\migrations\20260803170000_phase8_unified_dashboard\migration.sql",
    "src\lib\dashboard\api.ts",
    "src\lib\dashboard\notifications.ts",
    "src\lib\dashboard\queries.ts",
    "src\lib\dashboard\status.ts",
    "src\lib\dashboard\validation.ts",
    "src\components\dashboard\activity-list.tsx",
    "src\components\dashboard\notification-list.tsx",
    "src\components\dashboard\save-button.tsx",
    "src\app\dashboard\activity\page.tsx",
    "src\app\dashboard\notifications\page.tsx",
    "src\app\dashboard\payments\page.tsx",
    "src\app\dashboard\saved\page.tsx",
    "src\app\dashboard\profile\addresses\page.tsx",
    "src\app\api\dashboard\profile\route.ts",
    "src\app\api\dashboard\addresses\route.ts",
    "src\app\api\dashboard\addresses\[addressId]\route.ts",
    "src\app\api\dashboard\addresses\[addressId]\default\route.ts",
    "src\app\api\dashboard\addresses\[addressId]\delete\route.ts",
    "src\app\api\dashboard\notifications\read-all\route.ts",
    "src\app\api\dashboard\saved\toggle\route.ts",
    "tests\dashboard-status.test.ts",
    "tests\dashboard-validation.test.ts",
    "docs\PHASE_8_UNIFIED_DASHBOARD.md",
    "setup\RUN_PHASE8_WINDOWS.ps1"
)

foreach ($RelativePath in $RequiredFiles) {
    Require-File $RelativePath | Out-Null
}

Require-Literal "prisma\schema.prisma" "enum DashboardNotificationKind"
Require-Literal "prisma\schema.prisma" "enum SavedItemType"
Require-Literal "prisma\schema.prisma" "model DashboardNotification"
Require-Literal "prisma\schema.prisma" "model SavedItem"
Require-Literal "prisma\migrations\20260803170000_phase8_unified_dashboard\migration.sql" 'CREATE TABLE "DashboardNotification"'
Require-Literal "prisma\migrations\20260803170000_phase8_unified_dashboard\migration.sql" 'CREATE TABLE "SavedItem"'
Require-Literal "src\app\dashboard\page.tsx" "dashboardOverview"
Require-Literal "src\app\dashboard\layout.tsx" "dashboardNavigationWithUnread"
Require-Literal "src\config\navigation.ts" 'id: "dashboard-notifications"'
Require-Literal "src\config\navigation.ts" 'id: "dashboard-saved"'
Require-Literal "src\config\navigation.ts" 'id: "dashboard-activity"'
Require-Literal "src\lib\dashboard\notifications.ts" "Dashboard notification write failed"
Require-Literal "src\lib\dashboard\status.ts" '.replace(/\b\w/g'
Require-Literal "package.json" '"version": "0.9.0"'
Require-Literal "package.json" '"test:dashboard"'

$WriteRoutes = @(
    "src\app\api\dashboard\profile\route.ts",
    "src\app\api\dashboard\addresses\route.ts",
    "src\app\api\dashboard\addresses\[addressId]\route.ts",
    "src\app\api\dashboard\addresses\[addressId]\default\route.ts",
    "src\app\api\dashboard\addresses\[addressId]\delete\route.ts",
    "src\app\api\dashboard\notifications\[notificationId]\read\route.ts",
    "src\app\api\dashboard\notifications\read-all\route.ts",
    "src\app\api\dashboard\saved\toggle\route.ts"
)

foreach ($RelativePath in $WriteRoutes) {
    Require-Literal $RelativePath "assertSameOrigin"
    Require-Literal $RelativePath "getCurrentSession"
}

$NotificationIntegrations = @(
    "src\app\api\appointments\book\route.ts",
    "src\app\api\admin\healthcare\appointments\[appointmentId]\status\route.ts",
    "src\app\api\commerce\checkout\route.ts",
    "src\app\api\admin\commerce\orders\[orderId]\status\route.ts",
    "src\app\api\learning\enroll\route.ts",
    "src\app\api\admin\learning\certificates\route.ts"
)

foreach ($RelativePath in $NotificationIntegrations) {
    Require-Literal $RelativePath "createDashboardNotification"
}

$JsonFiles = @("package.json", "tsconfig.json")
foreach ($RelativePath in $JsonFiles) {
    $JsonPath = Require-File $RelativePath
    Get-Content -LiteralPath $JsonPath -Raw | ConvertFrom-Json | Out-Null
}

$Phase8SourceFiles = @()
$Phase8SourceFiles += @(
    Get-ChildItem `
        -LiteralPath (Join-Path $ProjectPath "src\lib\dashboard") `
        -File `
        -Recurse
)
$Phase8SourceFiles += @(
    Get-ChildItem `
        -LiteralPath (Join-Path $ProjectPath "src\components\dashboard") `
        -File `
        -Recurse
)
$Phase8SourceFiles += @(
    Get-ChildItem `
        -LiteralPath (Join-Path $ProjectPath "src\app\api\dashboard") `
        -File `
        -Recurse
)
$Phase8SourceFiles += @(
    Get-ChildItem `
        -LiteralPath (Join-Path $ProjectPath "src\app\dashboard") `
        -File `
        -Recurse
)

foreach ($File in $Phase8SourceFiles) {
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
        throw "Phase 8 whitespace validation failed."
    }
}

$TsxPath = Join-Path $ProjectPath "node_modules\.bin\tsx.cmd"
if (Test-Path -LiteralPath $TsxPath -PathType Leaf) {
    npm run test:dashboard
    if ($LASTEXITCODE -ne 0) {
        throw "Phase 8 dashboard tests failed."
    }
}
else {
    Write-Host "Local node_modules is absent; GitHub Actions will run the complete test suite." -ForegroundColor Yellow
}

Write-Host "PHASE 8 UNIFIED DASHBOARD STATIC VALIDATION PASSED" -ForegroundColor Green
