import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const read = (path: string) => fs.readFileSync(path, "utf8");

test("V11.62 requires exact tested CI evidence before client production deployment", () => {
  const workflow = read(".github/workflows/deploy-client-production.yml");

  assert.match(workflow, /actions:\s+read/);
  assert.match(workflow, /checks:\s+read/);
  assert.match(workflow, /Verify successful exact-SHA CI/);
  assert.match(workflow, /\^\[0-9a-f\]\{40\}\$/);
  for (const job of [
    "quality",
    "terraform-check",
    "publish-app",
    "publish-migrator",
    "security-image",
    "deploy-demo",
  ]) {
    assert.match(workflow, new RegExp(`"${job}"`));
  }
});

test("V11.62 aligns the client-production image gate with the main Trivy release", () => {
  const workflow = read(".github/workflows/deploy-client-production.yml");

  assert.match(workflow, /aquasec\/trivy:0\.69\.3 image/);
  assert.doesNotMatch(workflow, /aquasec\/trivy:0\.69\.2 image/);
});

test("V11.62 runs a non-secret remote production preflight before the pre-deployment backup", () => {
  const workflow = read(".github/workflows/deploy-client-production.yml");
  const preflight = read("deploy/production-preflight.sh");

  assert.match(workflow, /Verify remote production preflight/);
  assert.ok(
    workflow.indexOf("Verify remote production preflight") <
      workflow.indexOf("Create off-site pre-production backup"),
  );

  assert.match(preflight, /APP_URL must be a bare HTTPS production origin/);
  assert.doesNotMatch(preflight, /AUTH_REQUIRE_VERIFIED_CONTACT must remain true/);
  assert.match(preflight, /Application image is not pinned to the requested release SHA/);
  assert.match(preflight, /Migrator image must use the content-addressed 32-hex tag/);
  assert.match(preflight, /CHECK_OFFSITE_BACKUP CHECK_RESTORE_TEST CHECK_REPOSITORY_INTEGRITY/);
  assert.match(preflight, /holy-life-restic-check\.timer/);
  assert.match(preflight, /Root disk usage is \$\{disk_used\}%/);
  assert.doesNotMatch(preflight, /echo\s+"\$AUTH_SECRET"/);
  assert.doesNotMatch(preflight, /cat\s+"\$ENV_FILE"/);
  assert.doesNotMatch(preflight, /cat\s+"\$OPS_ENV"/);
});

test("V11.62 captures and retains non-secret release evidence after production deployment", () => {
  const workflow = read(".github/workflows/deploy-client-production.yml");
  const evidence = read("deploy/release-evidence.sh");

  assert.match(workflow, /Capture non-secret production release evidence/);
  assert.match(workflow, /actions\/upload-artifact@v6/);
  assert.match(workflow, /retention-days: 90/);

  assert.match(evidence, /Running release state mismatch/);
  assert.match(evidence, /SmokeSuite=PASS/);
  assert.match(evidence, /holy-life-offsite-backup\.timer/);
  assert.match(evidence, /last-restore-test-success/);
  assert.match(evidence, /last-repository-check-success/);
  assert.match(evidence, /EvidenceContainsSecrets=NO/);
  assert.match(evidence, /DeploymentEqualsLaunchApproval=NO/);
  assert.doesNotMatch(evidence, /read_dotenv "\$ENV_FILE" AUTH_SECRET/);
  assert.doesNotMatch(evidence, /source "\$ENV_FILE"/);
});

test("V11.62 keeps launch approval separate from deployment and documents handover ownership", () => {
  const handover = read("docs/V11_62_PRODUCTION_HANDOVER.md");
  const delivery = read("docs/CLIENT_PRODUCTION_DELIVERY.md");

  assert.match(handover, /\/admin\/launch-readiness/);
  assert.match(handover, /deployment may be healthy/i);
  assert.match(handover, /Client launch is complete only when/);
  assert.match(handover, /Primary Super Admin identity is confirmed/);
  assert.match(handover, /encrypted vault/);
  assert.match(handover, /Database migrations are not automatically reversed/);
  assert.match(delivery, /successful Holy Life CI checks/);
  assert.match(delivery, /It does \*\*not\*\* mean the business is ready for public launch/);
});

test("V11.62 updates operations documentation for V11.61 backup and access hardening", () => {
  const operations = read("docs/PRODUCTION_OPERATIONS.md");

  assert.match(operations, /database-backed media tables/);
  assert.match(operations, /repository-integrity timer/);
  assert.match(operations, /per-IP brute-force throttling/);
  assert.match(operations, /deploy\/production-preflight\.sh/);
  assert.match(operations, /deploy\/release-evidence\.sh/);
});

test("V11.62 makes the V11.61 per-IP login threshold explicit in new client environments", () => {
  const installer = read("setup/CONFIGURE_CLIENT_PRODUCTION.ps1");

  assert.match(installer, /LOGIN_MAX_ATTEMPTS=5/);
  assert.match(installer, /LOGIN_IP_MAX_ATTEMPTS=25/);
  assert.match(installer, /LOGIN_WINDOW_MINUTES=15/);
});

test("V11.62 is deployment and handover hardening only and introduces no migration", () => {
  assert.equal(
    fs.existsSync("prisma/migrations/20260912150000_v11_62_production_handover"),
    false,
  );
});
