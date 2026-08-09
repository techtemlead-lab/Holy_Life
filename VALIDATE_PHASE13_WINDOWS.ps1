param(
    [Parameter(Mandatory = $false)]
    [string]$ProjectPath = "G:\Current Project\Development\Holy Life Project\Holy Life Main\holy-life-phase-0-1-2"
)

$ErrorActionPreference = "Stop"

function Require-File {
    param([Parameter(Mandatory = $true)][string]$RelativePath)
    $Path = Join-Path $ProjectPath $RelativePath
    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) {
        throw "Phase 13 file is missing: $RelativePath"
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
        throw "Phase 13 validation failed: $RelativePath is missing '$Literal'."
    }
}

function Reject-Literal {
    param(
        [Parameter(Mandatory = $true)][string]$RelativePath,
        [Parameter(Mandatory = $true)][string]$Literal
    )
    $Text = [System.IO.File]::ReadAllText((Require-File $RelativePath))
    if ($Text.Contains($Literal)) {
        throw "Phase 13 validation failed: $RelativePath unexpectedly contains '$Literal'."
    }
}

if (-not (Test-Path -LiteralPath $ProjectPath -PathType Container)) {
    throw "Project path not found: $ProjectPath"
}

$ProjectPath = (Resolve-Path -LiteralPath $ProjectPath).Path
Set-Location $ProjectPath

$RequiredFiles = @(
    "prisma\migrations\20260809131000_phase13_analytics_audit_backup\migration.sql",
    "src\lib\analytics\validation.ts",
    "src\lib\analytics\queries.ts",
    "src\lib\audit\validation.ts",
    "src\lib\audit\queries.ts",
    "src\lib\operations\config.ts",
    "src\lib\operations\validation.ts",
    "src\lib\operations\queries.ts",
    "src\app\admin\analytics\page.tsx",
    "src\app\admin\audit\page.tsx",
    "src\app\admin\operations\backups\page.tsx",
    "src\app\api\admin\analytics\export.csv\route.ts",
    "src\app\api\admin\audit\export.csv\route.ts",
    "src\app\api\internal\operations\report\route.ts",
    "ops\operations\report-run.py",
    "ops\operations\report-run.sh",
    "ops\backup\check-repository.sh",
    "ops\systemd\holy-life-restic-check.service",
    "ops\systemd\holy-life-restic-check.timer",
    "tests\analytics-validation.test.ts",
    "tests\operations-validation.test.ts",
    "docs\PHASE_13_ANALYTICS_AUDIT_BACKUP.md",
    "setup\CONFIGURE_PHASE13_OPERATIONS_WINDOWS.ps1",
    "setup\RUN_PHASE13_WINDOWS.ps1"
)
foreach ($RelativePath in $RequiredFiles) { Require-File $RelativePath | Out-Null }

Require-Literal "prisma\schema.prisma" "enum OperationalRunKind"
Require-Literal "prisma\schema.prisma" "enum OperationalRunStatus"
Require-Literal "prisma\schema.prisma" "model OperationalRun"
Require-Literal "prisma\schema.prisma" "runKey     String               @unique"
Require-Literal "prisma\schema.prisma" "EXPORT"
Require-Literal "prisma\migrations\20260809131000_phase13_analytics_audit_backup\migration.sql" 'CREATE TABLE "OperationalRun"'
Require-Literal "prisma\migrations\20260809131000_phase13_analytics_audit_backup\migration.sql" 'ALTER TYPE "AuditAction" ADD VALUE ''EXPORT'''
Require-Literal "package.json" '"version": "0.14.0"'
Require-Literal "package.json" '"test:analytics"'
Require-Literal "package.json" '"test:operations"'

Require-Literal "src\lib\analytics\queries.ts" 'status: "VERIFIED"'
Require-Literal "src\lib\analytics\queries.ts" 'account: { is: { domain } }'
Require-Literal "src\lib\analytics\queries.ts" 'status: { notIn: ["CANCELLED", "REFUNDED"] }'
Require-Literal "src\lib\analytics\validation.ts" "Analytics range cannot exceed 366 days."
Require-Literal "src\app\admin\analytics\page.tsx" 'system.analytics.platform.view'
Require-Literal "src\app\admin\analytics\page.tsx" "requireGlobalPermission"
Require-Literal "src\app\api\admin\analytics\export.csv\route.ts" 'system.analytics.platform.export'
Require-Literal "src\app\api\admin\analytics\export.csv\route.ts" 'action: "EXPORT"'

Require-Literal "src\app\admin\audit\page.tsx" 'system.audit.audit-log.view'
Require-Literal "src\app\admin\audit\page.tsx" "requireGlobalPermission"
Require-Literal "src\app\api\admin\audit\export.csv\route.ts" 'system.audit.audit-log.export'
Require-Literal "src\app\api\admin\audit\export.csv\route.ts" "hasGlobalPermission"
Require-Literal "src\app\api\admin\audit\export.csv\route.ts" 'targetType: "AuditLogExport"'
Reject-Literal "src\app\api\admin\audit\export.csv\route.ts" "event.metadata"
Require-Literal "src\app\api\admin\reports\finance.csv\route.ts" 'targetType: "FinanceReportExport"'

Require-Literal "src\app\api\internal\operations\report\route.ts" "timingSafeEqual"
Require-Literal "src\app\api\internal\operations\report\route.ts" "contentLength > 16_384"
Require-Literal "src\lib\operations\validation.ts" "metadata is too large."
Reject-Literal "src\app\api\internal\operations\report\route.ts" "AUTH_SECRET"

Require-Literal "ops\backup\offsite-backup.sh" "pg_restore --list"
Require-Literal "ops\backup\offsite-backup.sh" "databaseSha256"
Require-Literal "ops\backup\offsite-backup.sh" '--keep-last "${RESTIC_KEEP_LAST:-2}"'
Require-Literal "ops\backup\offsite-backup.sh" '--keep-yearly "${RESTIC_KEEP_YEARLY:-2}"'
Require-Literal "ops\backup\restore-test.sh" "EXPECTED_SHA"
Require-Literal "ops\backup\restore-test.sh" "Prescription PatientClinicalProfile CommerceOrder CourseEnrollment"
Require-Literal "ops\backup\restore-latest.sh" "CONFIRM_RESTORE=YES_RESTORE_HOLY_LIFE"
Require-Literal "ops\backup\restore-latest.sh" "backup dump checksum mismatch"
Require-Literal "ops\backup\check-repository.sh" 'restic check --read-data-subset="$SUBSET"'
Require-Literal "ops\systemd\holy-life-restic-check.timer" "Persistent=true"
Require-Literal "ops\monitor\holy-life-monitor.sh" "last-repository-check-success"
Require-Literal "ops\monitor\holy-life-monitor.sh" 'CHECK_REPOSITORY_INTEGRITY="false"'
Require-Literal "ops\install-operations.sh" "holy-life-restic-check.timer"
Require-Literal "ops\install-operations.sh" "configure_optional_timer"
Require-Literal "ops\install-operations.sh" "RESTIC_REPOSITORY is required when backup/restore/repository checks are enabled"

Require-Literal "compose.production.yml" 'OPERATIONS_REPORT_SECRET: ${OPERATIONS_REPORT_SECRET:-}'
Require-Literal ".env.production.example" "OPERATIONS_REPORT_SECRET="
Require-Literal "setup\RUN_PHASE4_AND_HARDENING.ps1" "REPOSITORY_CHECK_MAX_AGE_HOURS"
Require-Literal "setup\RUN_PHASE4_AND_HARDENING.ps1" 'CHECK_REPOSITORY_INTEGRITY = "true"'
Require-Literal "setup\CONFIGURE_PHASE13_OPERATIONS_WINDOWS.ps1" "PHASE13_OPERATIONS_CONFIGURATION_OK"
Require-Literal "setup\CONFIGURE_PHASE13_OPERATIONS_WINDOWS.ps1" "PHASE13_BACKUP_MODE=local-only"
Require-Literal "setup\CONFIGURE_PHASE13_OPERATIONS_WINDOWS.ps1" "systemctl start holy-life-restic-check.service"

Require-Literal "src\lib\auth\session.ts" "hasGlobalPermission"
Require-Literal "src\lib\rbac\catalog.ts" 'permission("SYSTEM", "analytics", "platform", "view"'
Require-Literal "src\lib\rbac\catalog.ts" 'permission("SYSTEM", "audit", "audit-log", "export"'
Require-Literal "src\lib\rbac\catalog.ts" 'permission("SYSTEM", "operations", "backup", "view"'
Require-Literal "src\lib\rbac\navigation.ts" '"/admin/analytics", "system.analytics.platform.view"'
Require-Literal "src\lib\rbac\navigation.ts" '"/admin/audit", "system.audit.audit-log.view"'
Require-Literal "src\lib\rbac\navigation.ts" '"/admin/operations/backups", "system.operations.backup.view"'

foreach ($RelativePath in @("package.json", "tsconfig.json")) {
    Get-Content -LiteralPath (Require-File $RelativePath) -Raw | ConvertFrom-Json | Out-Null
}

if (Test-Path -LiteralPath (Join-Path $ProjectPath "node_modules") -PathType Container) {
    npm run db:generate
    if ($LASTEXITCODE -ne 0) { throw "Prisma generation failed." }

    npm run test:analytics
    if ($LASTEXITCODE -ne 0) { throw "Analytics tests failed." }

    npm run test:operations
    if ($LASTEXITCODE -ne 0) { throw "Operations tests failed." }

    npm run typecheck
    if ($LASTEXITCODE -ne 0) { throw "TypeScript typecheck failed." }
} else {
    Write-Host "Local node_modules is absent; GitHub Actions will run Prisma, full typecheck, tests, lint and build." -ForegroundColor Yellow
}

$Python = Get-Command python -ErrorAction SilentlyContinue
if ($Python) {
    & python scripts/secret-scan.py .
    if ($LASTEXITCODE -ne 0) { throw "Committed-secret scan failed." }
}

Write-Host "PHASE 13 ANALYTICS, AUDIT & BACKUP STATIC VALIDATION PASSED" -ForegroundColor Green
