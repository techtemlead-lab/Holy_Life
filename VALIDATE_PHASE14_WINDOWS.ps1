param(
    [Parameter(Mandatory = $false)]
    [string]$ProjectPath = "G:\Current Project\Development\Holy Life Project\Holy Life Main\holy-life-phase-0-1-2"
)

$ErrorActionPreference = "Stop"

function Require-File {
    param([Parameter(Mandatory = $true)][string]$RelativePath)
    $Path = Join-Path $ProjectPath $RelativePath
    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) {
        throw "Phase 14 file is missing: $RelativePath"
    }
    return $Path
}

function Require-Literal {
    param(
        [Parameter(Mandatory = $true)][string]$RelativePath,
        [Parameter(Mandatory = $true)][string]$Literal
    )
    $Text = [System.IO.File]::ReadAllText((Require-File $RelativePath))
    if (-not $Text.Contains($Literal)) {
        throw "Phase 14 validation failed: $RelativePath is missing '$Literal'."
    }
}

function Reject-Literal {
    param(
        [Parameter(Mandatory = $true)][string]$RelativePath,
        [Parameter(Mandatory = $true)][string]$Literal
    )
    $Text = [System.IO.File]::ReadAllText((Require-File $RelativePath))
    if ($Text.Contains($Literal)) {
        throw "Phase 14 validation failed: $RelativePath unexpectedly contains '$Literal'."
    }
}

if (-not (Test-Path -LiteralPath $ProjectPath -PathType Container)) {
    throw "Project path not found: $ProjectPath"
}

$ProjectPath = (Resolve-Path -LiteralPath $ProjectPath).Path
Set-Location -LiteralPath $ProjectPath

$RequiredFiles = @(
    "docs\PHASE_14_PRODUCTION_READINESS.md",
    "scripts\migration-safety-scan.py",
    "deploy\smoke-test.sh",
    "deploy\prune-release-images.sh",
    "src\app\not-found.tsx",
    "src\app\error.tsx",
    "src\app\global-error.tsx",
    "src\app\robots.ts",
    "src\app\sitemap.ts",
    "src\app\manifest.ts",
    "src\lib\launch\validation.ts",
    "src\lib\launch\status.ts",
    "src\lib\launch\queries.ts",
    "src\app\admin\launch-readiness\page.tsx",
    "src\app\api\admin\launch-readiness\acceptance\route.ts",
    "tests\launch-readiness.test.ts",
    "setup\RUN_PHASE14_WINDOWS.ps1"
)
foreach ($RelativePath in $RequiredFiles) { Require-File $RelativePath | Out-Null }

Require-Literal "package.json" '"version": "0.15.0"'
Require-Literal "package.json" '"test:launch": "tsx --test tests/launch-readiness.test.ts"'

Require-Literal "next.config.ts" "Content-Security-Policy"
Require-Literal "next.config.ts" "Strict-Transport-Security"
Require-Literal "next.config.ts" "max-age=31536000; includeSubDomains"
Require-Literal "next.config.ts" '{ key: "Cache-Control", value: "no-store, max-age=0" }'
Require-Literal "next.config.ts" "X-DNS-Prefetch-Control"
Reject-Literal "next.config.ts" "X-Powered-By"

Require-Literal "src\app\layout.tsx" "metadataBase"
Require-Literal "src\app\layout.tsx" 'icon: [{ url: "/brand-mark.svg", type: "image/svg+xml" }]'
Require-Literal "src\app\robots.ts" 'sitemap: `${origin}/sitemap.xml`'
Require-Literal "src\app\robots.ts" '"/admin"'
Require-Literal "src\app\sitemap.ts" '"/privacy"'
Require-Literal "src\app\sitemap.ts" '"/terms"'
Require-Literal "src\app\manifest.ts" 'name: "Holy Life"'
Require-Literal "src\app\not-found.tsx" "This page could not be found."
Require-Literal "src\app\error.tsx" '"use client"'
Require-Literal "src\app\global-error.tsx" '"use client"'

Require-Literal "src\lib\launch\validation.ts" 'key: "paymentSandbox"'
Require-Literal "src\lib\launch\validation.ts" 'key: "clinicalBrowser"'
Require-Literal "src\lib\launch\validation.ts" 'key: "insightsBrowser"'
Require-Literal "src\lib\launch\validation.ts" 'key: "legalReview"'
Require-Literal "src\lib\launch\validation.ts" 'key: "ownerSignoff"'
Require-Literal "src\lib\launch\status.ts" "blockers === 0 && manualPending === 0"
Require-Literal "src\lib\launch\queries.ts" 'paymentGatewayConfig.sslCommerzEnvironment !== "live"'
Require-Literal "src\lib\launch\queries.ts" "Local-only mode is not launch-ready."
Require-Literal "src\lib\launch\queries.ts" "must be reviewed by qualified legal counsel before client production launch"
Require-Literal "src\app\admin\launch-readiness\page.tsx" 'system.operations.launch-readiness.view'
Require-Literal "src\app\admin\launch-readiness\page.tsx" 'session.user.isSuperAdmin'
Require-Literal "src\app\api\admin\launch-readiness\acceptance\route.ts" "assertSameOrigin(request)"
Require-Literal "src\app\api\admin\launch-readiness\acceptance\route.ts" "if (!session?.user.isSuperAdmin)"
Require-Literal "src\app\api\admin\launch-readiness\acceptance\route.ts" 'targetType: "LaunchAcceptance"'
Reject-Literal "src\app\api\admin\launch-readiness\acceptance\route.ts" "String(error)"

Require-Literal "src\lib\rbac\catalog.ts" 'permission("SYSTEM", "operations", "launch-readiness", "view"'
Require-Literal "src\lib\rbac\navigation.ts" '"/admin/launch-readiness", "system.operations.launch-readiness.view"'
Require-Literal "src\config\navigation.ts" 'href: "/admin/launch-readiness"'

Require-Literal ".github\workflows\ci-cd.yml" "actions/cache@v5"
Require-Literal ".github\workflows\ci-cd.yml" "actions/upload-artifact@v6"
Require-Literal ".github\workflows\ci-cd.yml" "python3 scripts/migration-safety-scan.py prisma/migrations"
Require-Literal ".github\workflows\ci-cd.yml" "sudo chown -R"
Require-Literal ".github\workflows\security-scheduled.yml" "actions/cache@v5"
Require-Literal ".github\workflows\security-scheduled.yml" "aquasec/trivy:0.69.3"
Require-Literal ".github\workflows\security-scheduled.yml" "python3 scripts/migration-safety-scan.py prisma/migrations"
Reject-Literal ".github\workflows\ci-cd.yml" "actions/cache@v4"
Reject-Literal ".github\workflows\ci-cd.yml" "actions/upload-artifact@v4"
Reject-Literal ".github\workflows\security-scheduled.yml" "actions/cache@v4"

Require-Literal "scripts\migration-safety-scan.py" "HOLY_LIFE_ALLOW_DESTRUCTIVE_MIGRATION"
Require-Literal "scripts\migration-safety-scan.py" '"DROP TABLE"'
Require-Literal "scripts\migration-safety-scan.py" '"DROP COLUMN"'
Require-Literal "scripts\migration-safety-scan.py" '"TRUNCATE"'
Require-Literal "scripts\migration-safety-scan.py" '"DELETE FROM"'

Require-Literal "deploy\smoke-test.sh" "/api/health"
Require-Literal "deploy\smoke-test.sh" "content-security-policy:"
Require-Literal "deploy\smoke-test.sh" "/robots.txt"
Require-Literal "deploy\smoke-test.sh" "/sitemap.xml"
Require-Literal "deploy\smoke-test.sh" "/manifest.webmanifest"
Require-Literal "deploy\smoke-test.sh" "__holy-life-launch-smoke-not-found__"
Require-Literal "deploy\smoke-test.sh" "Login response must be no-store."
Require-Literal "deploy\smoke-test.sh" "Anonymous admin route did not redirect to login."

Require-Literal "deploy\deploy.sh" '"$APP_DIR/deploy/smoke-test.sh"'
Require-Literal "deploy\deploy.sh" 'CONFIRM_ROLLBACK=AUTOMATIC_DEPLOY_FAILURE'
Require-Literal "deploy\deploy.sh" '"$APP_DIR/deploy/prune-release-images.sh"'
Reject-Literal "deploy\deploy.sh" "docker image prune -f"

Require-Literal "deploy\prune-release-images.sh" 'keep["$current_app"]=1'
Require-Literal "deploy\prune-release-images.sh" 'keep["$previous_app"]=1'
Require-Literal "deploy\prune-release-images.sh" 'keep["$current_migrator"]=1'
Require-Literal "deploy\prune-release-images.sh" 'keep["$previous_migrator"]=1'
Reject-Literal "deploy\prune-release-images.sh" "docker system prune"
Reject-Literal "deploy\prune-release-images.sh" "docker volume prune"

Require-Literal "deploy\rollback.sh" "YES_ROLLBACK_HOLY_LIFE"
Require-Literal "deploy\rollback.sh" "AUTOMATIC_DEPLOY_FAILURE"
Require-Literal "deploy\rollback.sh" 'cp "$PREVIOUS_STATE" "$CURRENT_STATE"'
Require-Literal "deploy\rollback.sh" 'cp "$old_current" "$PREVIOUS_STATE"'
Require-Literal "deploy\rollback.sh" "Database migrations are not reversed automatically"

Require-Literal "tests\launch-readiness.test.ts" "readinessSummary becomes ready only with zero blockers and all manual gates accepted"
Require-Literal "docs\PHASE_14_PRODUCTION_READINESS.md" "The page is fail-closed."
Require-Literal "docs\PHASE_14_PRODUCTION_READINESS.md" "code/deployment completion and business launch approval are separate states"

foreach ($RelativePath in @("package.json", "tsconfig.json")) {
    Get-Content -LiteralPath (Require-File $RelativePath) -Raw | ConvertFrom-Json | Out-Null
}

$Python = Get-Command python -ErrorAction SilentlyContinue
if ($Python) {
    & python scripts/migration-safety-scan.py prisma/migrations
    if ($LASTEXITCODE -ne 0) { throw "Migration destructive-safety scan failed." }

    & python scripts/secret-scan.py .
    if ($LASTEXITCODE -ne 0) { throw "Committed-secret scan failed." }
}

if (Test-Path -LiteralPath (Join-Path $ProjectPath "node_modules") -PathType Container) {
    npm run db:generate
    if ($LASTEXITCODE -ne 0) { throw "Prisma generation failed." }

    npm run test:launch
    if ($LASTEXITCODE -ne 0) { throw "Launch-readiness tests failed." }

    npm run typecheck
    if ($LASTEXITCODE -ne 0) { throw "TypeScript typecheck failed." }
} else {
    Write-Host "Local node_modules is absent; GitHub Actions will run Prisma, lint, semantic TypeScript, tests and build." -ForegroundColor Yellow
}

git diff --check
if ($LASTEXITCODE -ne 0) { throw "git diff whitespace validation failed." }

Write-Host "PHASE 14 PRODUCTION READINESS STATIC VALIDATION PASSED" -ForegroundColor Green
