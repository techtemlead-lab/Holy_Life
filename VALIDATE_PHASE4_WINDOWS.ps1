param([string] $ProjectPath = (Split-Path -Parent $MyInvocation.MyCommand.Path))
$ErrorActionPreference = "Stop"
$required = @(
  "prisma\migrations\20260801153000_phase_4_public_website_cms\migration.sql",
  "src\app\admin\website\page.tsx",
  "src\app\api\admin\website\pages\route.ts",
  "src\components\cms\public-page-renderer.tsx",
  "src\lib\cms\defaults.ts",
  "ops\backup\offsite-backup.sh",
  "ops\backup\restore-test.sh",
  "ops\monitor\holy-life-monitor.sh",
  "ops\hardening\harden-vps.sh",
  ".github\workflows\security-scheduled.yml",
  ".github\workflows\deploy-client-production.yml",
  "setup\RUN_PHASE4_AND_HARDENING.ps1",
  "setup\CONFIGURE_CLIENT_PRODUCTION.ps1",
  "setup\MIGRATE_TERRAFORM_STATE_HCP.ps1",
  "setup\RECOVER_NEW_VPS_WINDOWS.ps1"
)
foreach ($relative in $required) {
  $path = Join-Path $ProjectPath $relative
  if (-not (Test-Path -LiteralPath $path)) { throw "Missing required Phase 4 file: $relative" }
}
$schema = Get-Content (Join-Path $ProjectPath "prisma\schema.prisma") -Raw
foreach ($model in @("WebsitePage", "WebsiteSection", "WebsitePageRevision", "WebsiteMedia")) {
  if ($schema -notmatch "model\s+$model\s*\{") { throw "Prisma model missing: $model" }
}
$workflow = Get-Content (Join-Path $ProjectPath ".github\workflows\ci-cd.yml") -Raw
foreach ($text in @("security-image:", "aquasec/trivy:0.69.2", "scripts/secret-scan.py")) {
  if (-not $workflow.Contains($text)) { throw "CI security control missing: $text" }
}
Write-Host "PHASE 4 + DEVOPS HARDENING STATIC VALIDATION PASSED" -ForegroundColor Green
