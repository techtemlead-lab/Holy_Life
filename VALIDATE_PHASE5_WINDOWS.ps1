param(
    [Parameter(Mandatory = $false)]
    [string]$ProjectPath = $PSScriptRoot
)

$ErrorActionPreference = "Stop"
$ProjectPath = (Resolve-Path -LiteralPath $ProjectPath).Path

$RequiredFiles = @(
    "prisma\migrations\20260801193000_phase5_doctor_appointment\migration.sql",
    "src\lib\appointments\availability.ts",
    "src\lib\appointments\service.ts",
    "src\app\appointment\page.tsx",
    "src\app\api\appointments\book\route.ts",
    "src\app\admin\healthcare\departments\page.tsx",
    "src\app\admin\healthcare\doctors\page.tsx",
    "src\app\admin\healthcare\schedules\page.tsx",
    "src\app\admin\healthcare\appointments\page.tsx",
    "src\app\dashboard\healthcare\appointments\page.tsx",
    "tests\appointment-availability.test.ts",
    "tests\appointment-status.test.ts",
    "tests\appointment-time.test.ts",
    "docs\PHASE_5_DOCTOR_APPOINTMENT.md"
)

foreach ($RelativePath in $RequiredFiles) {
    $FullPath = Join-Path $ProjectPath $RelativePath
    if (-not (Test-Path -LiteralPath $FullPath -PathType Leaf)) {
        throw "Phase 5 required file is missing: $RelativePath"
    }
}

$Schema = Get-Content -LiteralPath (Join-Path $ProjectPath "prisma\schema.prisma") -Raw
$SchemaTokens = @(
    "model MedicalDepartment",
    "model DoctorProfile",
    "model DoctorSchedule",
    "model DoctorAvailabilityOverride",
    "model PatientProfile",
    "model Appointment",
    "enum AppointmentStatus",
    "@@unique([doctorId, appointmentDate, startTime, slotNumber])"
)
foreach ($Token in $SchemaTokens) {
    if (-not $Schema.Contains($Token)) {
        throw "Prisma schema is missing Phase 5 token: $Token"
    }
}

$Package = Get-Content -LiteralPath (Join-Path $ProjectPath "package.json") -Raw | ConvertFrom-Json
if ($Package.version -ne "0.6.0") {
    throw "Expected package version 0.6.0; found $($Package.version)."
}
if (-not $Package.scripts.'test:appointments') {
    throw "package.json is missing test:appointments."
}

$PermissionCatalog = Get-Content -LiteralPath (Join-Path $ProjectPath "src\lib\rbac\catalog.ts") -Raw
$RequiredPermissionDefinitions = [ordered]@{
    "healthcare.doctors.department.view" = 'permission("HEALTHCARE", "doctors", "department", "view"'
    "healthcare.doctors.doctor.view" = 'permission("HEALTHCARE", "doctors", "doctor", "view"'
    "healthcare.doctors.schedule.manage" = 'permission("HEALTHCARE", "doctors", "schedule", "manage"'
    "healthcare.appointments.appointment.create" = 'permission("HEALTHCARE", "appointments", "appointment", "create"'
    "healthcare.appointments.appointment.reschedule" = 'permission("HEALTHCARE", "appointments", "appointment", "reschedule"'
    "healthcare.appointments.payment.update" = 'permission("HEALTHCARE", "appointments", "payment", "update"'
}

foreach ($Entry in $RequiredPermissionDefinitions.GetEnumerator()) {
    if (-not $PermissionCatalog.Contains([string]$Entry.Value)) {
        throw "RBAC catalog is missing permission definition: $($Entry.Key)"
    }
}

Write-Host "PHASE 5 DOCTOR + APPOINTMENT STATIC VALIDATION PASSED" -ForegroundColor Green
