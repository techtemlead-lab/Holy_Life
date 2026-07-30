param(
    [string] $ProjectPath = (Get-Location).Path,
    [switch] $RunNodeChecks
)

$ErrorActionPreference = "Stop"
Set-Location $ProjectPath

$RequiredFiles = @(
    "prisma\migrations\20260730170000_phase_3_rbac_admin\migration.sql",
    "src\lib\rbac\catalog.ts",
    "src\lib\rbac\navigation.ts",
    "src\app\super-admin\administration\admins\page.tsx",
    "src\app\super-admin\administration\roles\page.tsx",
    "src\app\api\super-admin\admins\route.ts",
    "src\app\api\super-admin\roles\route.ts",
    "compose.production.yml",
    ".github\workflows\ci-cd.yml",
    "deploy\deploy.sh",
    "setup\SETUP_EVERYTHING.ps1",
    "infrastructure\terraform\github-environment\main.tf"
)

$Missing = $RequiredFiles | Where-Object { -not (Test-Path -LiteralPath $_) }
if ($Missing) {
    throw "Phase 3 validation failed. Missing: $($Missing -join ', ')"
}

$Package = Get-Content package.json -Raw | ConvertFrom-Json
if ($Package.version -ne "0.4.0") {
    throw "Expected package version 0.4.0, found $($Package.version)."
}

$Schema = Get-Content prisma\schema.prisma -Raw
foreach ($Token in @("enum DataScope", "model AdminInvitation", "defaultDataScope", "ROLE_CHANGE")) {
    if (-not $Schema.Contains($Token)) { throw "Prisma schema is missing $Token" }
}

if ($RunNodeChecks) {
    if (-not (Get-Command npm -ErrorAction SilentlyContinue)) { throw "npm is required for Node checks." }
    npm install --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { throw "npm install failed." }
    npm run db:generate
    if ($LASTEXITCODE -ne 0) { throw "Prisma generation failed." }
    npm run lint
    if ($LASTEXITCODE -ne 0) { throw "Lint failed." }
    npm run typecheck
    if ($LASTEXITCODE -ne 0) { throw "Typecheck failed." }
    npm run test
    if ($LASTEXITCODE -ne 0) { throw "Tests failed." }
}

Write-Host "PHASE 3 VALIDATION PASSED" -ForegroundColor Green
Write-Host "Project: $ProjectPath"
Write-Host "Node checks: $($RunNodeChecks.IsPresent)"
