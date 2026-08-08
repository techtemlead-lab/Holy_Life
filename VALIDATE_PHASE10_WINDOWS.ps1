param(
    [Parameter(Mandatory = $false)]
    [string]$ProjectPath = "G:\Current Project\Development\Holy Life Project\Holy Life Main\holy-life-phase-0-1-2"
)

$ErrorActionPreference = "Stop"

function Require-File {
    param([Parameter(Mandatory = $true)][string]$RelativePath)
    $Path = Join-Path $ProjectPath $RelativePath
    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) {
        throw "Phase 10 file is missing: $RelativePath"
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
        throw "Phase 10 validation failed: $RelativePath is missing '$Literal'."
    }
}

if (-not (Test-Path -LiteralPath $ProjectPath -PathType Container)) {
    throw "Project path not found: $ProjectPath"
}

$ProjectPath = (Resolve-Path -LiteralPath $ProjectPath).Path
Set-Location $ProjectPath

$RequiredFiles = @(
    "prisma\migrations\20260809030000_phase10_messaging_automation\migration.sql",
    "src\lib\messaging\config.ts",
    "src\lib\messaging\signature.ts",
    "src\lib\messaging\template.ts",
    "src\lib\messaging\validation.ts",
    "src\lib\messaging\service.ts",
    "src\lib\messaging\dispatcher.ts",
    "src\lib\messaging\queries.ts",
    "src\app\admin\messages\page.tsx",
    "src\app\api\admin\messages\send\route.ts",
    "src\app\api\admin\messages\templates\route.ts",
    "src\app\api\admin\messages\templates\[templateId]\status\route.ts",
    "src\app\api\admin\messages\campaigns\[campaignId]\cancel\route.ts",
    "src\app\api\admin\messages\deliveries\[deliveryId]\retry\route.ts",
    "src\app\api\dashboard\notifications\preferences\route.ts",
    "src\app\api\internal\messaging\dispatch\route.ts",
    "src\app\api\integrations\messaging\status\route.ts",
    "ops\messaging\dispatch.sh",
    "ops\systemd\holy-life-messaging-dispatch.service",
    "ops\systemd\holy-life-messaging-dispatch.timer",
    "tests\messaging-signature.test.ts",
    "tests\messaging-template.test.ts",
    "tests\messaging-validation.test.ts",
    "docs\PHASE_10_MESSAGING_AUTOMATION.md",
    "setup\RUN_PHASE10_WINDOWS.ps1"
)

foreach ($RelativePath in $RequiredFiles) {
    Require-File $RelativePath | Out-Null
}

Require-Literal "prisma\schema.prisma" "enum MessagingChannel"
Require-Literal "prisma\schema.prisma" "enum MessagingPurpose"
Require-Literal "prisma\schema.prisma" "enum MessagingDeliveryStatus"
Require-Literal "prisma\schema.prisma" "model MessagingPreference"
Require-Literal "prisma\schema.prisma" "model MessagingTemplate"
Require-Literal "prisma\schema.prisma" "model MessagingCampaign"
Require-Literal "prisma\schema.prisma" "model MessagingDelivery"
Require-Literal "prisma\migrations\20260809030000_phase10_messaging_automation\migration.sql" 'CREATE TABLE "MessagingDelivery"'
Require-Literal "src\lib\messaging\signature.ts" 'createHmac("sha256"'
Require-Literal "src\lib\messaging\signature.ts" "timingSafeEqual"
Require-Literal "src\lib\messaging\dispatcher.ts" "Recovered from stale delivery lock."
Require-Literal "src\lib\messaging\dispatcher.ts" "MESSAGING_WEBHOOK_URL must use HTTPS in production."
Require-Literal "src\lib\messaging\service.ts" 'purpose === "MARKETING"'
Require-Literal "src\lib\messaging\service.ts" "emailVerifiedAt"
Require-Literal "src\lib\messaging\service.ts" "phoneVerifiedAt"
Require-Literal "src\lib\messaging\config.ts" "MESSAGING_CAMPAIGN_MAX_RECIPIENTS"
Require-Literal "src\lib\dashboard\notifications.ts" "queueAutomaticMessaging"
Require-Literal "src\lib\rbac\catalog.ts" 'permission("SYSTEM", "messaging", "campaign", "send",'
Require-Literal "src\lib\rbac\catalog.ts" 'permission("SYSTEM", "messaging", "campaign", "cancel",'
Require-Literal "src\lib\rbac\catalog.ts" 'code: "COMMUNICATION_MANAGER"'
Require-Literal "src\lib\rbac\navigation.ts" '["/admin/messages", "system.messaging.campaign.view"]'
Require-Literal "src\config\navigation.ts" 'id: "admin-messages"'
Require-Literal "prisma\seed.ts" 'key: "phase10.messaging.seed-version"'
Require-Literal "package.json" '"version": "0.11.0"'
Require-Literal "package.json" '"test:messaging"'
Require-Literal ".env.production.example" "MESSAGING_MODE=disabled"
Require-Literal "compose.production.yml" 'MESSAGING_DISPATCH_SECRET: ${MESSAGING_DISPATCH_SECRET:-}'
Require-Literal "docs\PHASE_10_MESSAGING_AUTOMATION.md" "Marketing always requires explicit"

$SameOriginRoutes = @(
    "src\app\api\admin\messages\send\route.ts",
    "src\app\api\admin\messages\templates\route.ts",
    "src\app\api\admin\messages\templates\[templateId]\status\route.ts",
    "src\app\api\admin\messages\campaigns\[campaignId]\cancel\route.ts",
    "src\app\api\admin\messages\deliveries\[deliveryId]\retry\route.ts",
    "src\app\api\dashboard\notifications\preferences\route.ts"
)
foreach ($RelativePath in $SameOriginRoutes) {
    Require-Literal $RelativePath "assertSameOrigin"
    Require-Literal $RelativePath "getCurrentSession"
}

$AdminPermissionRoutes = @(
    "src\app\api\admin\messages\send\route.ts",
    "src\app\api\admin\messages\templates\route.ts",
    "src\app\api\admin\messages\templates\[templateId]\status\route.ts",
    "src\app\api\admin\messages\campaigns\[campaignId]\cancel\route.ts",
    "src\app\api\admin\messages\deliveries\[deliveryId]\retry\route.ts"
)
foreach ($RelativePath in $AdminPermissionRoutes) {
    Require-Literal $RelativePath "hasPermission"
}

Require-Literal "src\app\api\internal\messaging\dispatch\route.ts" "timingSafeEqual"
Require-Literal "src\lib\messaging\config.ts" "MESSAGING_DISPATCH_SECRET"
Require-Literal "src\app\api\integrations\messaging\status\route.ts" "verifyMessagingSignature"
Require-Literal "src\lib\messaging\config.ts" "MESSAGING_CALLBACK_SECRET"

$ProviderNeutralFiles = @()
$ProviderNeutralFiles += @(Get-ChildItem -LiteralPath (Join-Path $ProjectPath "src\lib\messaging") -File -Recurse)
$ProviderNeutralFiles += @(Get-ChildItem -LiteralPath (Join-Path $ProjectPath "src\app\api\admin\messages") -File -Recurse)
$ProviderNeutralFiles += @(Get-ChildItem -LiteralPath (Join-Path $ProjectPath "src\app\api\integrations\messaging") -File -Recurse)
foreach ($File in $ProviderNeutralFiles) {
    $Text = [System.IO.File]::ReadAllText($File.FullName).ToLowerInvariant()
    foreach ($Forbidden in @("twilio", "sendgrid", "mailgun", "sslcommerz")) {
        if ($Text.Contains($Forbidden)) {
            throw "Provider-specific dependency '$Forbidden' is unexpectedly referenced in $($File.FullName)."
        }
    }
}

foreach ($RelativePath in @("package.json", "tsconfig.json")) {
    $JsonPath = Require-File $RelativePath
    Get-Content -LiteralPath $JsonPath -Raw | ConvertFrom-Json | Out-Null
}

$MessagingFiles = @()
$MessagingFiles += @(Get-ChildItem -LiteralPath (Join-Path $ProjectPath "src\lib\messaging") -File -Recurse)
$MessagingFiles += @(Get-ChildItem -LiteralPath (Join-Path $ProjectPath "src\app\admin\messages") -File -Recurse)
$MessagingFiles += @(Get-ChildItem -LiteralPath (Join-Path $ProjectPath "src\app\api\admin\messages") -File -Recurse)
foreach ($File in $MessagingFiles) {
    $Bytes = [System.IO.File]::ReadAllBytes($File.FullName)
    foreach ($Byte in $Bytes) {
        if ($Byte -lt 32 -and $Byte -notin @(9, 10, 13)) {
            throw "Unexpected control byte in $($File.FullName)."
        }
    }
}


if (Test-Path -LiteralPath ".git" -PathType Container) {
    git diff --check
    if ($LASTEXITCODE -ne 0) { throw "Phase 10 whitespace validation failed." }
}

$TsxPath = Join-Path $ProjectPath "node_modules\.bin\tsx.cmd"
if (Test-Path -LiteralPath $TsxPath -PathType Leaf) {
    npm run test:messaging
    if ($LASTEXITCODE -ne 0) { throw "Phase 10 messaging tests failed." }
}
else {
    Write-Host "Local node_modules is absent; GitHub Actions will run the complete test suite." -ForegroundColor Yellow
}

Write-Host "PHASE 10 MESSAGING AUTOMATION STATIC VALIDATION PASSED" -ForegroundColor Green
