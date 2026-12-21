import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  LAUNCH_ACCEPTANCE_GATES,
  parseLaunchAcceptance,
  withLaunchAcceptanceUpdate,
} from "../src/lib/launch/validation";
import { readinessSummary } from "../src/lib/launch/status";

const root = process.cwd();

function collectShellScripts(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...collectShellScripts(rel));
    else if (entry.isFile() && entry.name.endsWith(".sh")) results.push(rel.replaceAll("\\", "/"));
  }
  return results.sort();
}

function findBashBinary(): string | null {
  for (const candidate of [
    "C:\\Program Files\\Git\\bin\\bash.exe",
    "C:\\Program Files\\Git\\usr\\bin\\bash.exe",
    "/bin/bash",
    "/usr/bin/bash",
  ]) {
    if (fs.existsSync(candidate)) {
      try {
        execFileSync(candidate, ["-lc", "exit 0"], { stdio: "ignore" });
        return candidate;
      } catch {
        continue;
      }
    }
  }
  return null;
}

test("all deploy and ops Linux shell scripts use LF endings, bash shebangs, and pass bash -n syntax validation", (t) => {
  const scripts = [...collectShellScripts("deploy"), ...collectShellScripts("ops")];
  assert.ok(scripts.length >= 20, `Expected at least 20 shell scripts, found ${scripts.length}.`);

  const bash = findBashBinary();

  for (const rel of scripts) {
    const content = fs.readFileSync(path.join(root, rel), "utf8");
    assert.doesNotMatch(content, /\r\n/, `${rel} must use LF line endings for Ubuntu Linux execution.`);
    assert.match(content, /^#!\/usr\/bin\/env bash\b|^#!\/bin\/bash\b/, `${rel} must declare a bash shebang.`);

    if (bash) {
      execFileSync(bash, ["-n", path.join(root, rel)], { stdio: "pipe" });
    }
  }

  if (!bash) {
    t.skip("Working bash binary is unavailable in this sandbox; LF and shebang checks verified.");
  }
});

test("final-uat-evidence.sh reports actual SSLCOMMERZ, bKash, SMS, and WhatsApp provider settings safely", () => {
  const script = fs.readFileSync(path.join(root, "deploy/final-uat-evidence.sh"), "utf8");

  assert.doesNotMatch(script, /PAYMENT_GATEWAY_ENVIRONMENT/);
  assert.match(script, /SSLCOMMERZ_ENVIRONMENT/);
  assert.match(script, /BKASH_ENVIRONMENT/);
  assert.match(script, /SMS_PROVIDER/);
  assert.match(script, /WHATSAPP_PROVIDER/);

  for (const sensitiveKey of [
    "AUTH_SECRET",
    "POSTGRES_PASSWORD",
    "RESTIC_PASSWORD",
    "AWS_SECRET_ACCESS_KEY",
    "SMTP_PASSWORD",
    "SSLCOMMERZ_STORE_PASSWORD",
    "BKASH_APP_SECRET",
    "BKASH_PASSWORD",
    "BKASH_IPN_SECRET",
  ]) {
    assert.doesNotMatch(script, new RegExp(sensitiveKey), `final-uat-evidence.sh must never reference ${sensitiveKey}`);
  }
});

test("launch readiness gate enforces all 7 manual acceptances plus 0 blockers before READY FOR LAUNCH", () => {
  assert.equal(LAUNCH_ACCEPTANCE_GATES.length, 7);

  let state = parseLaunchAcceptance(null);
  assert.equal(readinessSummary([], state).ready, false);

  for (let i = 0; i < LAUNCH_ACCEPTANCE_GATES.length - 1; i += 1) {
    state = withLaunchAcceptanceUpdate(state, {
      key: LAUNCH_ACCEPTANCE_GATES[i]!.key,
      status: "PASSED",
      updatedAt: "2026-12-14T00:00:00.000Z",
      updatedBy: "Primary Super Admin",
      note: "Accepted in UAT.",
    });
    assert.equal(
      readinessSummary([{ key: "https", label: "HTTPS", detail: "ok", status: "PASS", group: "CONFIGURATION" }], state).ready,
      false,
      "Cannot be ready until all 7 manual gates pass.",
    );
  }

  const lastGate = LAUNCH_ACCEPTANCE_GATES[LAUNCH_ACCEPTANCE_GATES.length - 1]!;
  state = withLaunchAcceptanceUpdate(state, {
    key: lastGate.key,
    status: "PASSED",
    updatedAt: "2026-12-14T00:00:00.000Z",
    updatedBy: "Primary Super Admin",
    note: "Final sign-off.",
  });

  // Still blocked if even one automated check is BLOCK
  assert.equal(
    readinessSummary([{ key: "backup-evidence", label: "Backup", detail: "missing", status: "BLOCK", group: "OPERATIONS" }], state).ready,
    false,
  );
  // Ready only with 0 blockers + all 7 manual gates PASSED
  assert.equal(
    readinessSummary([{ key: "https", label: "HTTPS", detail: "ok", status: "PASS", group: "CONFIGURATION" }], state).ready,
    true,
  );
});

test("V11.63 closure record keeps GO launch decision unapproved until live handover completion", () => {
  const closure = fs.readFileSync(path.join(root, "docs/V11_63_FINAL_UAT_LAUNCH_CLOSURE.md"), "utf8");
  assert.match(closure, /- \[ \] \*\*GO — public launch approved\*\*/);
});
