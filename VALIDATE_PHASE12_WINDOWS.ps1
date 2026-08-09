param(
    [Parameter(Mandatory = $false)]
    [string]$ProjectPath = "G:\Current Project\Development\Holy Life Project\Holy Life Main\holy-life-phase-0-1-2"
)

$ErrorActionPreference = "Stop"

function Require-File {
    param([Parameter(Mandatory = $true)][string]$RelativePath)
    $Path = Join-Path $ProjectPath $RelativePath
    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) { throw "Phase 12 file is missing: $RelativePath" }
    return $Path
}

function Require-Literal {
    param([Parameter(Mandatory = $true)][string]$RelativePath, [Parameter(Mandatory = $true)][string]$Literal)
    $Text = [System.IO.File]::ReadAllText((Require-File $RelativePath))
    if (-not $Text.Contains($Literal)) { throw "Phase 12 validation failed: $RelativePath is missing '$Literal'." }
}

function Reject-Literal {
    param([Parameter(Mandatory = $true)][string]$RelativePath, [Parameter(Mandatory = $true)][string]$Literal)
    $Text = [System.IO.File]::ReadAllText((Require-File $RelativePath))
    if ($Text.Contains($Literal)) { throw "Phase 12 validation failed: $RelativePath unexpectedly contains '$Literal'." }
}

if (-not (Test-Path -LiteralPath $ProjectPath -PathType Container)) { throw "Project path not found: $ProjectPath" }
$ProjectPath = (Resolve-Path -LiteralPath $ProjectPath).Path
Set-Location $ProjectPath

$RequiredFiles = @(
    "prisma\migrations\20260809112000_phase12_advanced_healthcare\migration.sql",
    "src\lib\clinical\access.ts",
    "src\lib\clinical\validation.ts",
    "src\lib\clinical\service.ts",
    "src\lib\clinical\queries.ts",
    "src\components\clinical\prescription-form.tsx",
    "src\app\admin\healthcare\patients\[patientId]\page.tsx",
    "src\app\admin\healthcare\patients\records\page.tsx",
    "src\app\admin\healthcare\prescriptions\page.tsx",
    "src\app\admin\healthcare\prescriptions\create\page.tsx",
    "src\app\admin\healthcare\prescriptions\[prescriptionId]\page.tsx",
    "src\app\admin\healthcare\prescriptions\[prescriptionId]\print\page.tsx",
    "src\app\dashboard\healthcare\prescriptions\page.tsx",
    "src\app\dashboard\healthcare\records\page.tsx",
    "tests\clinical-code.test.ts",
    "tests\clinical-validation.test.ts",
    "docs\PHASE_12_ADVANCED_HEALTHCARE.md",
    "setup\RUN_PHASE12_WINDOWS.ps1"
)
foreach ($RelativePath in $RequiredFiles) { Require-File $RelativePath | Out-Null }

Require-Literal "prisma\schema.prisma" "enum PrescriptionStatus"
Require-Literal "prisma\schema.prisma" "model PatientClinicalProfile"
Require-Literal "prisma\schema.prisma" "model ClinicalEncounter"
Require-Literal "prisma\schema.prisma" "model PatientVital"
Require-Literal "prisma\schema.prisma" "model Prescription"
Require-Literal "prisma\schema.prisma" "@@unique([appointmentId, version])"
Require-Literal "prisma\migrations\20260809112000_phase12_advanced_healthcare\migration.sql" 'CREATE TABLE "PatientClinicalProfile"'
Require-Literal "prisma\migrations\20260809112000_phase12_advanced_healthcare\migration.sql" 'CREATE TABLE "Prescription"'
Require-Literal "package.json" '"version": "0.13.0"'
Require-Literal "package.json" '"test:clinical"'

Require-Literal "src\lib\clinical\service.ts" 'Prisma.TransactionIsolationLevel.Serializable'
Require-Literal "src\lib\clinical\service.ts" 'Signed or voided prescriptions are immutable. Create a revision instead.'
Require-Literal "src\lib\clinical\service.ts" 'Only the assigned doctor or primary Super Admin can sign this prescription.'
Require-Literal "src\lib\clinical\service.ts" 'Only the assigned doctor or primary Super Admin can void this signed prescription.'
Require-Literal "src\lib\clinical\service.ts" 'status: "SIGNED", signedById: user.id, signedAt: new Date()'
Require-Literal "src\lib\clinical\service.ts" 'supersedes: { connect: { id: current.id } }'
Require-Literal "src\lib\clinical\service.ts" 'Only a signed or voided prescription can start a revision.'
Require-Literal "src\lib\clinical\service.ts" 'await tx.clinicalEncounter.upsert'
Require-Literal "src\lib\clinical\validation.ts" 'export class ClinicalValidationError extends Error'
Require-Literal "src\lib\clinical\validation.ts" 'exceeds the ${maxLength}-character limit.'
Reject-Literal "src\lib\clinical\validation.ts" '.slice(0, maxLength)'
Require-Literal "src\lib\clinical\api.ts" 'export function clinicalErrorMessage'
Reject-Literal "src\app\api\admin\healthcare\prescriptions\route.ts" 'error instanceof Error ? error.message'
Reject-Literal "src\lib\clinical\service.ts" "as any"
Reject-Literal "src\lib\clinical\service.ts" "@ts-ignore"

$WriteRoutes = @(
    "src\app\api\admin\healthcare\patients\[patientId]\clinical-profile\route.ts",
    "src\app\api\admin\healthcare\patients\[patientId]\vitals\route.ts",
    "src\app\api\admin\healthcare\appointments\[appointmentId]\clinical\route.ts",
    "src\app\api\admin\healthcare\prescriptions\route.ts",
    "src\app\api\admin\healthcare\prescriptions\[prescriptionId]\route.ts",
    "src\app\api\admin\healthcare\prescriptions\[prescriptionId]\sign\route.ts",
    "src\app\api\admin\healthcare\prescriptions\[prescriptionId]\revise\route.ts",
    "src\app\api\admin\healthcare\prescriptions\[prescriptionId]\void\route.ts"
)
foreach ($RelativePath in $WriteRoutes) {
    Require-Literal $RelativePath "assertSameOrigin"
    Require-Literal $RelativePath "getCurrentSession"
    Require-Literal $RelativePath "hasPermission"
    Require-Literal $RelativePath "writeAuditLog"
}

Require-Literal "src\app\dashboard\healthcare\prescriptions\page.tsx" 'status: "SIGNED"'
Require-Literal "src\app\dashboard\healthcare\prescriptions\[prescriptionId]\page.tsx" 'patient: { userId: session.user.id }'
Require-Literal "src\app\dashboard\healthcare\records\page.tsx" 'where: { userId: session.user.id }'
Require-Literal "src\app\admin\healthcare\patients\[patientId]\page.tsx" 'action: "VIEW_SENSITIVE_DATA"'
Require-Literal "src\app\admin\healthcare\prescriptions\[prescriptionId]\page.tsx" 'action: "VIEW_SENSITIVE_DATA"'
Require-Literal "src\app\admin\healthcare\prescriptions\[prescriptionId]\print\page.tsx" "Signed in Holy Life by authenticated account:"
Require-Literal "src\lib\rbac\navigation.ts" '"/admin/healthcare/patients/records", "healthcare.patients.clinical-record.view"'
Require-Literal "src\config\navigation.ts" 'href: "/admin/healthcare/prescriptions/create"'
Reject-Literal "src\config\navigation.ts" 'href: "/admin/healthcare/prescriptions/templates"'

foreach ($RelativePath in @("package.json", "tsconfig.json")) {
    Get-Content -LiteralPath (Require-File $RelativePath) -Raw | ConvertFrom-Json | Out-Null
}

if (Test-Path -LiteralPath (Join-Path $ProjectPath "node_modules") -PathType Container) {
    npm run db:generate
    if ($LASTEXITCODE -ne 0) { throw "Prisma generation failed." }
    npm run test:clinical
    if ($LASTEXITCODE -ne 0) { throw "Clinical tests failed." }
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

Write-Host "PHASE 12 ADVANCED HEALTHCARE STATIC VALIDATION PASSED" -ForegroundColor Green
