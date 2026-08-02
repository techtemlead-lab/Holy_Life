param(
    [Parameter(Mandatory = $false)]
    [string]$ProjectPath = $PSScriptRoot
)

$ErrorActionPreference = "Stop"
$ProjectPath = (Resolve-Path -LiteralPath $ProjectPath).Path

$Required = @(
    "prisma/migrations/20260802180000_phase7_learning/migration.sql",
    "src/app/courses/page.tsx",
    "src/app/courses/[slug]/page.tsx",
    "src/app/admin/learning/courses/page.tsx",
    "src/app/dashboard/learning/courses/page.tsx",
    "src/lib/learning/service.ts",
    "tests/learning-progress.test.ts"
)

foreach ($Relative in $Required) {
    $Path = Join-Path $ProjectPath $Relative
    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) {
        throw "Missing Phase 7 file: $Relative"
    }
}

$SchemaPath = Join-Path $ProjectPath "prisma/schema.prisma"
$Schema = Get-Content -LiteralPath $SchemaPath -Raw

foreach ($Model in @(
    "CourseCategory",
    "InstructorProfile",
    "Course",
    "CourseModule",
    "CourseLesson",
    "CourseEnrollment",
    "LessonProgress",
    "Quiz",
    "QuizQuestion",
    "QuizAttempt",
    "CourseCertificate",
    "CourseReview"
)) {
    $Pattern = "model\s+" + [regex]::Escape($Model) + "\s*\{"
    if ($Schema -notmatch $Pattern) {
        throw "Prisma model missing: $Model"
    }
}

$CatalogPath = Join-Path $ProjectPath "src/lib/rbac/catalog.ts"
$Catalog = Get-Content -LiteralPath $CatalogPath -Raw
$Permissions = @(
    "learning.courses.course.view",
    "learning.courses.module.manage",
    "learning.courses.lesson.manage",
    "learning.enrollments.enrollment.manage",
    "learning.assessments.quiz.manage",
    "learning.certificates.certificate.issue"
)

foreach ($Permission in $Permissions) {
    $Parts = $Permission.Split(".")
    $Pattern = 'permission\("LEARNING",\s*"' +
        [regex]::Escape($Parts[1]) + '",\s*"' +
        [regex]::Escape($Parts[2]) + '",\s*"' +
        [regex]::Escape($Parts[3]) + '"'

    if ($Catalog -notmatch $Pattern) {
        throw "RBAC catalog is missing permission: $Permission"
    }
}

$ApiRoot = Join-Path $ProjectPath "src/app/api"
$ApiRoutes = Get-ChildItem `
    -LiteralPath $ApiRoot `
    -Filter "route.ts" `
    -File `
    -Recurse |
Where-Object {
    $_.FullName -like "*learning*"
}

if ($ApiRoutes.Count -lt 10) {
    throw "Expected at least 10 Phase 7 learning API routes."
}

foreach ($Route in $ApiRoutes) {
    $Text = Get-Content -LiteralPath $Route.FullName -Raw

    if ($Text -notmatch "assertSameOrigin") {
        throw "Learning POST route is missing same-origin validation: $($Route.FullName)"
    }

    if ($Text -notmatch "getCurrentSession") {
        throw "Learning POST route is missing authenticated-session handling: $($Route.FullName)"
    }
}

$MigrationPath = Join-Path `
    $ProjectPath `
    "prisma/migrations/20260802180000_phase7_learning/migration.sql"
$Migration = Get-Content -LiteralPath $MigrationPath -Raw

foreach ($Table in @(
    "Course",
    "CourseModule",
    "CourseLesson",
    "CourseEnrollment",
    "LessonProgress",
    "Quiz",
    "CourseCertificate"
)) {
    if ($Migration -notmatch ('CREATE TABLE "' + [regex]::Escape($Table) + '"')) {
        throw "Migration table missing: $Table"
    }
}

git -C $ProjectPath diff --check
if ($LASTEXITCODE -ne 0) {
    throw "git diff whitespace validation failed"
}

Write-Host "PHASE 7 COURSE + LEARNING STATIC VALIDATION PASSED" -ForegroundColor Green
