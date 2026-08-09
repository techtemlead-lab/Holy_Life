param(
    [Parameter(Mandatory = $false)]
    [string]$ProjectPath = "G:\Current Project\Development\Holy Life Project\Holy Life Main\holy-life-phase-0-1-2"
)

$ErrorActionPreference = "Stop"

function Require-File {
    param([Parameter(Mandatory = $true)][string]$RelativePath)
    $Path = Join-Path $ProjectPath $RelativePath
    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) {
        throw "Phase 11 file is missing: $RelativePath"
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
        throw "Phase 11 validation failed: $RelativePath is missing '$Literal'."
    }
}

function Reject-Literal {
    param(
        [Parameter(Mandatory = $true)][string]$RelativePath,
        [Parameter(Mandatory = $true)][string]$Literal
    )
    $Path = Require-File $RelativePath
    $Text = [System.IO.File]::ReadAllText($Path)
    if ($Text.Contains($Literal)) {
        throw "Phase 11 validation failed: $RelativePath unexpectedly contains '$Literal'."
    }
}

if (-not (Test-Path -LiteralPath $ProjectPath -PathType Container)) {
    throw "Project path not found: $ProjectPath"
}

$ProjectPath = (Resolve-Path -LiteralPath $ProjectPath).Path
Set-Location $ProjectPath

$RequiredFiles = @(
    "prisma\migrations\20260809041000_phase11_online_payment_gateway\migration.sql",
    "src\lib\payments\gateway\config.ts",
    "src\lib\payments\gateway\validation.ts",
    "src\lib\payments\gateway\sslcommerz.ts",
    "src\lib\payments\gateway\signature.ts",
    "src\lib\payments\gateway\service.ts",
    "src\lib\payments\gateway\queries.ts",
    "src\app\api\payments\gateway\sslcommerz\initiate\route.ts",
    "src\app\api\payments\gateway\sslcommerz\ipn\route.ts",
    "src\app\api\payments\gateway\sslcommerz\success\route.ts",
    "src\app\api\payments\gateway\sslcommerz\fail\route.ts",
    "src\app\api\payments\gateway\sslcommerz\cancel\route.ts",
    "src\app\api\internal\payments\reconcile\route.ts",
    "src\app\admin\finance\gateways\page.tsx",
    "src\app\api\admin\finance\gateways\[attemptId]\revalidate\route.ts",
    "src\app\payment\gateway\result\page.tsx",
    "ops\payments\reconcile.sh",
    "ops\systemd\holy-life-payment-reconcile.service",
    "ops\systemd\holy-life-payment-reconcile.timer",
    "tests\payment-gateway-signature.test.ts",
    "tests\payment-gateway-validation.test.ts",
    "docs\PHASE_11_ONLINE_PAYMENT_GATEWAY.md",
    "setup\CONFIGURE_SSLCOMMERZ_WINDOWS.ps1",
    "setup\RUN_PHASE11_WINDOWS.ps1"
)
foreach ($RelativePath in $RequiredFiles) {
    Require-File $RelativePath | Out-Null
}

Require-Literal "prisma\schema.prisma" "enum PaymentGatewayProvider"
Require-Literal "prisma\schema.prisma" "enum PaymentGatewayAttemptStatus"
Require-Literal "prisma\schema.prisma" "model PaymentGatewayAttempt"
Require-Literal "prisma\schema.prisma" "gatewayAttemptId     String?"
Require-Literal "prisma\schema.prisma" "ONLINE_GATEWAY"
Require-Literal "prisma\migrations\20260809041000_phase11_online_payment_gateway\migration.sql" 'CREATE TABLE "PaymentGatewayAttempt"'
Require-Literal "prisma\migrations\20260809041000_phase11_online_payment_gateway\migration.sql" 'CREATE UNIQUE INDEX "PaymentTransaction_gatewayAttemptId_key"'

Require-Literal "src\lib\payments\gateway\sslcommerz.ts" "/gwprocess/v4/api.php"
Require-Literal "src\lib\payments\gateway\sslcommerz.ts" "/validator/api/validationserverAPI.php"
Require-Literal "src\lib\payments\gateway\sslcommerz.ts" "/validator/api/merchantTransIDvalidationAPI.php"
Require-Literal "src\lib\payments\gateway\sslcommerz.ts" "SSLCOMMERZ returned an unexpected gateway host."
Require-Literal "src\lib\payments\gateway\config.ts" "Online payment gateway requires an HTTPS APP_URL outside local development."
Require-Literal "src\lib\payments\gateway\signature.ts" 'createHash("md5")'
Require-Literal "src\lib\payments\gateway\signature.ts" "timingSafeEqual"
Require-Literal "src\app\api\payments\gateway\sslcommerz\ipn\route.ts" "verifySslCommerzIpnSignature"
Require-Literal "src\app\api\payments\gateway\sslcommerz\ipn\route.ts" "validateAndApplySslCommerz"
Require-Literal "src\app\api\payments\gateway\sslcommerz\success\route.ts" "validateAndApplySslCommerz"

Require-Literal "src\lib\payments\gateway\validation.ts" "SSLCOMMERZ_MIN_BDT = 10"
Require-Literal "src\lib\payments\gateway\validation.ts" "SSLCOMMERZ_MAX_BDT = 500_000"
Require-Literal "src\lib\payments\gateway\validation.ts" "more than two decimal places"
Require-Literal "src\lib\payments\gateway\validation.ts" 'return "CURRENCY_MISSING"'
Require-Literal "src\lib\payments\gateway\validation.ts" 'return "RISK_LEVEL_MISSING"'
Require-Literal "src\lib\payments\gateway\validation.ts" 'return riskLevel === 1 ? "RISK_LEVEL_HIGH" : null'
Require-Literal "src\lib\payments\gateway\service.ts" 'status: "REVIEW_REQUIRED"'
Require-Literal "src\lib\payments\gateway\service.ts" "recordVerifiedGatewayPaymentInTransaction"
Require-Literal "src\lib\payments\gateway\service.ts" "Prisma.TransactionIsolationLevel.Serializable"
Require-Literal "src\lib\payments\gateway\service.ts" 'error.code === "P2002"'
Require-Literal "src\lib\payments\gateway\service.ts" "querySslCommerzTransaction"
Require-Literal "src\lib\payments\gateway\service.ts" "provider reconciliation found no completed transaction"
Require-Literal "src\lib\finance\service.ts" "gatewayAttemptId: input.gatewayAttemptId"
Require-Literal "src\lib\finance\service.ts" 'status: "VERIFIED"'

# Browser fail/cancel redirects are not trusted evidence and must not mutate payment state.
Reject-Literal "src\app\api\payments\gateway\sslcommerz\fail\route.ts" "markGatewayAttemptTerminal"
Reject-Literal "src\app\api\payments\gateway\sslcommerz\cancel\route.ts" "markGatewayAttemptTerminal"
Require-Literal "src\app\api\payments\gateway\sslcommerz\fail\route.ts" "Browser redirects are not trusted payment evidence."
Require-Literal "src\app\api\payments\gateway\sslcommerz\cancel\route.ts" "Browser redirects are not trusted payment evidence."

# Gateway code may never write business PAID state directly.
$TrustedGatewayFiles = @()
$TrustedGatewayFiles += @(Get-ChildItem -LiteralPath (Join-Path $ProjectPath "src\lib\payments\gateway") -File -Recurse)
$TrustedGatewayFiles += @(Get-ChildItem -LiteralPath (Join-Path $ProjectPath "src\app\api\payments\gateway") -File -Recurse)
foreach ($File in $TrustedGatewayFiles) {
    $Text = [System.IO.File]::ReadAllText($File.FullName)
    if ($Text.Contains('paymentStatus: "PAID"')) {
        throw "Gateway code bypasses the finance ledger in $($File.FullName)."
    }
}

# Commerce must reject unavailable/unverified/unsupported online checkout before order writes.
Require-Literal "src\app\api\commerce\checkout\route.ts" "paymentGatewayAvailable()"
Require-Literal "src\app\api\commerce\checkout\route.ts" "Online payment requires both a verified email address and a verified phone number."
Require-Literal "src\lib\commerce\service.ts" 'if (input.paymentMethod === "ONLINE_GATEWAY")'
Require-Literal "src\lib\commerce\service.ts" "gatewayAmount(grandTotal)"
Require-Literal "src\app\checkout\page.tsx" "canUseOnlineGateway"

Require-Literal "src\lib\rbac\catalog.ts" 'permission("SYSTEM", "finance", "gateway", "view",'
Require-Literal "src\lib\rbac\catalog.ts" 'permission("SYSTEM", "finance", "gateway", "manage",'
Require-Literal "src\lib\rbac\navigation.ts" '["/admin/finance/gateways", "system.finance.gateway.view"]'
Require-Literal "src\config\navigation.ts" 'id: "admin-finance-gateways"'

Require-Literal "src\app\api\payments\gateway\sslcommerz\initiate\route.ts" "assertSameOrigin"
Require-Literal "src\app\api\payments\gateway\sslcommerz\initiate\route.ts" "getCurrentSession"
Require-Literal "src\app\api\admin\finance\gateways\[attemptId]\revalidate\route.ts" "assertSameOrigin"
Require-Literal "src\app\api\admin\finance\gateways\[attemptId]\revalidate\route.ts" "hasPermission"
Require-Literal "src\app\api\internal\payments\reconcile\route.ts" "timingSafeEqual"

Require-Literal ".env.example" "PAYMENT_GATEWAY_MODE=disabled"
Require-Literal ".env.example" "SSLCOMMERZ_STORE_ID="
Require-Literal ".env.example" "SSLCOMMERZ_STORE_PASSWORD="
Require-Literal ".env.production.example" "PAYMENT_GATEWAY_MODE=disabled"
Require-Literal "compose.production.yml" 'PAYMENT_GATEWAY_MODE: ${PAYMENT_GATEWAY_MODE:-disabled}'
Require-Literal "ops\payments\reconcile.sh" "PAYMENT_RECONCILE_SECRET"
Require-Literal "ops\systemd\holy-life-payment-reconcile.timer" "OnUnitActiveSec=5m"
Require-Literal "setup\CONFIGURE_SSLCOMMERZ_WINDOWS.ps1" "-AsSecureString"
Require-Literal "setup\CONFIGURE_SSLCOMMERZ_WINDOWS.ps1" "sudo -n /opt/holy-life/ops/install-operations.sh"
Require-Literal "setup\CONFIGURE_SSLCOMMERZ_WINDOWS.ps1" "PAYMENT_RECONCILE_SECRET"
Require-Literal "package.json" '"version": "0.12.0"'
Require-Literal "package.json" '"test:payments"'
Require-Literal "docs\PHASE_11_ONLINE_PAYMENT_GATEWAY.md" "browser fail/cancel redirects are advisory only"
Require-Literal "docs\PHASE_11_ONLINE_PAYMENT_GATEWAY.md" "does **not**"

foreach ($RelativePath in @("package.json", "tsconfig.json")) {
    $JsonPath = Require-File $RelativePath
    Get-Content -LiteralPath $JsonPath -Raw | ConvertFrom-Json | Out-Null
}

$GatewaySourceFiles = @()
$GatewaySourceFiles += @(Get-ChildItem -LiteralPath (Join-Path $ProjectPath "src\lib\payments\gateway") -File -Recurse)
$GatewaySourceFiles += @(Get-ChildItem -LiteralPath (Join-Path $ProjectPath "src\app\api\payments\gateway") -File -Recurse)
foreach ($File in $GatewaySourceFiles) {
    $Bytes = [System.IO.File]::ReadAllBytes($File.FullName)
    foreach ($Byte in $Bytes) {
        if ($Byte -lt 32 -and $Byte -notin @(9, 10, 13)) {
            throw "Unexpected control byte in $($File.FullName)."
        }
    }
}

if (Test-Path -LiteralPath ".git" -PathType Container) {
    git diff --check
    if ($LASTEXITCODE -ne 0) { throw "Phase 11 whitespace validation failed." }
}

$TsxPath = Join-Path $ProjectPath "node_modules\.bin\tsx.cmd"
if (Test-Path -LiteralPath $TsxPath -PathType Leaf) {
    npm run test:payments
    if ($LASTEXITCODE -ne 0) { throw "Phase 11 payment-gateway tests failed." }
}
else {
    Write-Host "Local node_modules is absent; GitHub Actions will run the complete test suite." -ForegroundColor Yellow
}

Write-Host "PHASE 11 ONLINE PAYMENT GATEWAY STATIC VALIDATION PASSED" -ForegroundColor Green
