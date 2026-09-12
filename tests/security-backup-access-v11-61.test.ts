import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const read = (path: string) => fs.readFileSync(path, "utf8");

test("V11.61 adds durable failed-login audit semantics additively", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read("prisma/migrations/20260912134000_v11_61_security_access_monitoring/migration.sql");
  const validation = read("src/lib/audit/validation.ts");

  assert.match(schema, /\bLOGIN_FAILED\b/);
  assert.match(migration, /ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'LOGIN_FAILED'/);
  assert.match(validation, /"LOGIN_FAILED"/);
  assert.doesNotMatch(migration, /\b(?:DROP|TRUNCATE|DELETE FROM)\b/i);
});

test("V11.61 records failed member, admin and Super Admin sign-ins without storing raw identifiers", () => {
  for (const path of [
    "src/app/api/auth/login/route.ts",
    "src/app/api/admin/login/route.ts",
    "src/app/api/super-admin/login/route.ts",
  ]) {
    const source = read(path);
    assert.match(source, /action: "LOGIN_FAILED"/);
    assert.match(source, /hashSensitiveValue\(/);
    assert.match(source, /recordLoginFailure\(ipThrottleKey, authConfig\.loginIpMaxAttempts\)/);
    assert.doesNotMatch(source, /metadata:\s*\{[^}]*identifier:/s);
  }
});

test("V11.61 adds a bounded per-IP brute-force control without replacing credential-pair throttling", () => {
  const config = read("src/lib/auth/config.ts");
  const throttle = read("src/lib/auth/throttle.ts");
  const compose = read("compose.production.yml");

  assert.match(config, /loginIpMaxAttempts: integerFromEnv\("LOGIN_IP_MAX_ATTEMPTS", 25\)/);
  assert.match(throttle, /maxAttempts = authConfig\.loginMaxAttempts/);
  assert.match(throttle, /nextCount >= maxAttempts/);
  assert.match(compose, /LOGIN_IP_MAX_ATTEMPTS: \$\{LOGIN_IP_MAX_ATTEMPTS:-25\}/);
});

test("V11.61 exposes authentication, lockout, active-session and sensitive-access monitoring", () => {
  const queries = read("src/lib/audit/queries.ts");
  const page = read("src/app/admin/audit/page.tsx");

  assert.match(queries, /export async function securityOverview/);
  assert.match(queries, /action: "LOGIN_FAILED"/);
  assert.match(queries, /db\.session\.count/);
  assert.match(queries, /\["BACKUP", "RESTORE_TEST", "REPOSITORY_CHECK"\]/);
  assert.match(page, /Security monitoring/);
  assert.match(page, /Authentication activity/);
  assert.match(page, /Backup & restore readiness/);
});

test("V11.61 preserves role-based audit access and CSV export controls", () => {
  const page = read("src/app/admin/audit/page.tsx");
  const exportRoute = read("src/app/api/admin/audit/export.csv/route.ts");

  assert.match(page, /requireGlobalPermission\("system\.audit\.audit-log\.view"/);
  assert.match(page, /hasGlobalPermission\(session\.user, "system\.audit\.audit-log\.export"\)/);
  assert.match(exportRoute, /system\.audit\.audit-log\.export/);
});

test("V11.61 restore verification covers database-backed media tables", () => {
  const restore = read("ops/backup/restore-test.sh");

  for (const table of [
    "StoredMediaAsset",
    "DoctorProfileImage",
    "ProductImage",
    "WellnessTransformationImage",
  ]) {
    assert.match(restore, new RegExp(table));
  }
  assert.match(restore, /database-backed media verification/);
});

test("V11.61 keeps off-site backup retention, repository checks and scheduled security scanning intact", () => {
  const backup = read("ops/backup/offsite-backup.sh");
  const repository = read("ops/backup/check-repository.sh");
  const workflow = read(".github/workflows/security-scheduled.yml");

  assert.match(backup, /restic forget/);
  assert.match(backup, /RESTIC_KEEP_DAILY/);
  assert.match(repository, /restic check --read-data-subset/);
  assert.match(workflow, /Secret scan/);
  assert.match(workflow, /Weekly exact image scan/);
});
