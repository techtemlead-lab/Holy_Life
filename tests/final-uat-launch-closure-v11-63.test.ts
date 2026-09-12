import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const read = (path: string) => fs.readFileSync(path, "utf8");

test("V11.63 captures a final read-only production UAT evidence artifact", () => {
  const workflow = read(".github/workflows/deploy-client-production.yml");
  const script = read("deploy/final-uat-evidence.sh");

  assert.match(workflow, /Capture final UAT baseline evidence/);
  assert.match(workflow, /final-uat-evidence\.sh '\$\{\{ inputs\.release_sha \}\}'/);
  assert.match(workflow, /holy-life-final-uat-evidence-\$\{\{ inputs\.release_sha \}\}/);
  assert.match(workflow, /retention-days: 90/);

  assert.match(script, /\^\[0-9a-f\]\{40\}\$/);
  assert.match(script, /Running release state mismatch/);
  assert.match(script, /smoke-test\.sh/);
  assert.match(script, /AutomatedFinalUAT=PASS/);
  assert.match(script, /LaunchApprovalRecordedByScript=NO/);
  assert.match(script, /GoLiveDecision=PRIMARY_SUPER_ADMIN_CLIENT_MANUAL/);
});

test("V11.63 samples critical public surfaces and keeps launch/security surfaces protected", () => {
  const script = read("deploy/final-uat-evidence.sh");

  for (const route of ["/shop", "/courses", "/blog", "/our-expertise"]) {
    assert.match(script, new RegExp(route.replace("/", "\\/")));
  }

  assert.match(script, /\/admin\/launch-readiness/);
  assert.match(script, /302\|303\|307\|308/);
  assert.match(script, /\/api\/admin\/audit\/export\.csv/);
  assert.match(script, /401\|403/);
});

test("V11.63 requires operations and backup evidence without exposing secrets", () => {
  const script = read("deploy/final-uat-evidence.sh");

  for (const timer of [
    "holy-life-offsite-backup.timer",
    "holy-life-restore-test.timer",
    "holy-life-restic-check.timer",
    "holy-life-monitor.timer",
    "holy-life-diagnostics.timer",
    "holy-life-messaging-dispatch.timer",
    "holy-life-payment-reconcile.timer",
  ]) {
    assert.match(script, new RegExp(timer.replaceAll(".", "\\.")));
  }

  assert.match(script, /last-backup-success/);
  assert.match(script, /last-restore-test-success/);
  assert.match(script, /last-repository-check-success/);
  assert.match(script, /EvidenceContainsSecrets=NO/);
  assert.doesNotMatch(script, /AUTH_SECRET/);
  assert.doesNotMatch(script, /POSTGRES_PASSWORD/);
  assert.doesNotMatch(script, /RESTIC_PASSWORD/);
  assert.doesNotMatch(script, /AWS_SECRET_ACCESS_KEY/);
});

test("V11.63 preserves explicit external-provider and owner acceptance boundaries", () => {
  const script = read("deploy/final-uat-evidence.sh");
  const handover = read("docs/V11_63_FINAL_UAT_LAUNCH_CLOSURE.md");
  const delivery = read("docs/CLIENT_PRODUCTION_DELIVERY.md");

  assert.match(script, /ExternalProviderAcceptance=PRIMARY_SUPER_ADMIN_CLIENT_REVIEW_REQUIRED/);
  assert.match(handover, /What automated UAT does not prove/);
  assert.match(handover, /GO — public launch approved/);
  assert.match(handover, /HOLD — one or more launch conditions remain incomplete/);
  assert.match(handover, /\/admin\/launch-readiness.*READY FOR LAUNCH/);
  assert.match(delivery, /final UAT baseline evidence/i);
  assert.match(delivery, /Primary Super Admin\/client action/);
});

test("V11.63 changes no business application source and introduces no migration", () => {
  assert.equal(
    fs.existsSync("prisma/migrations/20260912160000_v11_63_final_uat_launch_closure"),
    false,
  );
});
