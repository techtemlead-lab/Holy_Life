param(
    [Parameter(Mandatory = $false)]
    [string]$ProjectPath = $PSScriptRoot
)

$ErrorActionPreference = "Stop"
$ProjectPath = (Resolve-Path -LiteralPath $ProjectPath).Path

$RequiredFiles = @(
    "prisma\migrations\20260802153000_phase6_ecommerce\migration.sql",
    "src\lib\commerce\service.ts",
    "src\lib\commerce\money.ts",
    "src\lib\commerce\stock.ts",
    "src\lib\commerce\status.ts",
    "src\app\shop\page.tsx",
    "src\app\shop\[slug]\page.tsx",
    "src\app\cart\page.tsx",
    "src\app\checkout\page.tsx",
    "src\app\api\commerce\checkout\route.ts",
    "src\app\admin\commerce\products\page.tsx",
    "src\app\admin\commerce\orders\page.tsx",
    "src\app\admin\commerce\products\inventory\page.tsx",
    "src\app\dashboard\shopping\orders\page.tsx",
    "tests\commerce-money.test.ts",
    "tests\commerce-status.test.ts",
    "tests\commerce-stock.test.ts",
    "docs\PHASE_6_ECOMMERCE.md"
)

foreach ($RelativePath in $RequiredFiles) {
    $FullPath = Join-Path $ProjectPath $RelativePath
    if (-not (Test-Path -LiteralPath $FullPath -PathType Leaf)) {
        throw "Phase 6 required file is missing: $RelativePath"
    }
}

$Schema = Get-Content -LiteralPath (Join-Path $ProjectPath "prisma\schema.prisma") -Raw
$SchemaTokens = @(
    "model ProductCategory",
    "model Product",
    "model ProductVariant",
    "model CommerceCart",
    "model CommerceOrder",
    "model CommerceOrderItem",
    "model StockMovement",
    "model Coupon",
    "model RefundRequest",
    "model ProductReview",
    "enum CommerceOrderStatus",
    "checkoutKey     String                @unique"
)
foreach ($Token in $SchemaTokens) {
    if (-not $Schema.Contains($Token)) {
        throw "Prisma schema is missing Phase 6 token: $Token"
    }
}

$Package = Get-Content -LiteralPath (Join-Path $ProjectPath "package.json") -Raw | ConvertFrom-Json
if ($Package.version -ne "0.7.0") {
    throw "Expected package version 0.7.0; found $($Package.version)."
}
if (-not $Package.scripts.'test:commerce') {
    throw "package.json is missing test:commerce."
}

$Catalog = Get-Content -LiteralPath (Join-Path $ProjectPath "src\lib\rbac\catalog.ts") -Raw
$PermissionDefinitions = @(
    'permission("COMMERCE", "catalog", "product", "view"',
    'permission("COMMERCE", "catalog", "product", "create"',
    'permission("COMMERCE", "catalog", "coupon", "manage"',
    'permission("COMMERCE", "inventory", "stock", "update"',
    'permission("COMMERCE", "orders", "order", "update-status"',
    'permission("COMMERCE", "orders", "refund", "approve"',
    'permission("COMMERCE", "shipping", "shipping", "manage"',
    'permission("COMMERCE", "reports", "commerce-report", "view"'
)
foreach ($Definition in $PermissionDefinitions) {
    if (-not $Catalog.Contains($Definition)) {
        throw "RBAC catalog is missing Phase 6 permission definition: $Definition"
    }
}

$Checkout = Get-Content -LiteralPath (Join-Path $ProjectPath "src\lib\commerce\service.ts") -Raw
foreach ($Guard in @("TransactionIsolationLevel.Serializable", "checkoutKey", "stockMovement.create", "couponRedemption.create", "transitionOrderStatus", "CommerceOrderCancellation")) {
    if (-not $Checkout.Contains($Guard)) {
        throw "Checkout safety guard is missing: $Guard"
    }
}


$RefundRoute = Get-Content -LiteralPath (Join-Path $ProjectPath "src\app\api\admin\commerce\refunds\[refundId]\route.ts") -Raw
foreach ($Guard in @("assertRefundTransition", 'paymentStatus !== "PAID"', 'status: "COMPLETED"')) {
    if (-not $RefundRoute.Contains($Guard)) {
        throw "Refund workflow guard is missing: $Guard"
    }
}

$CustomerRefundRoute = Get-Content -LiteralPath (Join-Path $ProjectPath "src\app\api\dashboard\shopping\orders\[orderId]\refund\route.ts") -Raw
if (-not $CustomerRefundRoute.Contains('paymentStatus: "PAID"')) {
    throw "Customer refund creation must require a fully paid order."
}

$ApiRoot = Join-Path $ProjectPath "src\app\api"
$Routes = Get-ChildItem -LiteralPath $ApiRoot -Filter "route.ts" -Recurse | Where-Object {
    $_.FullName -like "*\commerce\*" -or $_.FullName -like "*\shopping\*"
}
foreach ($Route in $Routes) {
    $Text = Get-Content -LiteralPath $Route.FullName -Raw
    if ($Text.Contains("export async function POST") -and -not $Text.Contains("assertSameOrigin")) {
        throw "Commerce POST route is missing same-origin protection: $($Route.FullName)"
    }
}

Write-Host "PHASE 6 E-COMMERCE STATIC VALIDATION PASSED" -ForegroundColor Green
