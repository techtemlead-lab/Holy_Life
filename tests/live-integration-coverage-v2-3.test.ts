import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();

function read(relPath: string): string {
  return fs.readFileSync(path.join(root, relPath), "utf8");
}

test("live DB and HTTP E2E integration scripts and suites exist for all five critical flows", () => {
  const pkg = JSON.parse(read("package.json")) as { scripts?: Record<string, string> };
  assert.equal(pkg.scripts?.["test:integration"], "tsx --test tests/integration/*.integration.test.ts");
  assert.equal(pkg.scripts?.["test:e2e:http"], "tsx --test tests/integration/http-e2e-smoke.integration.test.ts");

  const files = [
    "tests/integration/helpers.ts",
    "tests/integration/auth-login.integration.test.ts",
    "tests/integration/commerce-stock-finance.integration.test.ts",
    "tests/integration/clinical-sign-lock.integration.test.ts",
    "tests/integration/lms-assignment-certificate.integration.test.ts",
    "tests/integration/http-e2e-smoke.integration.test.ts",
  ];

  for (const file of files) {
    assert.ok(fs.existsSync(path.join(root, file)), `Missing live integration file: ${file}`);
  }

  for (const suite of files.slice(1)) {
    const source = read(suite);
    assert.match(source, /\bfinally\s*\{/, `${suite} must clean up fixtures inside a finally block.`);
    assert.match(source, /disconnectLiveDb\(/, `${suite} must disconnect the PostgreSQL pool in after().`);
    assert.match(source, /getLiveDb\(/, `${suite} must connect to a real PostgreSQL instance.`);
  }
});

test("live integration suites exercise real production domain modules rather than mocks", () => {
  const auth = read("tests/integration/auth-login.integration.test.ts");
  assert.match(auth, /createSession/);
  assert.match(auth, /revokeSessionByToken/);
  assert.match(auth, /recordLoginFailure/);

  const commerce = read("tests/integration/commerce-stock-finance.integration.test.ts");
  assert.match(commerce, /addCartItem/);
  assert.match(commerce, /checkout/);
  assert.match(commerce, /recordVerifiedTransaction/);
  assert.match(commerce, /transitionOrderStatus/);
  assert.match(commerce, /cancelAbandonedOnlineOrders/);

  const clinical = read("tests/integration/clinical-sign-lock.integration.test.ts");
  assert.match(clinical, /createPrescriptionDraft/);
  assert.match(clinical, /signPrescription/);
  assert.match(clinical, /createPrescriptionRevision/);
  assert.match(clinical, /voidPrescription/);

  const lms = read("tests/integration/lms-assignment-certificate.integration.test.ts");
  assert.match(lms, /enrollStudent/);
  assert.match(lms, /updateLessonProgress/);
  assert.match(lms, /readAssignmentFile/);
  assert.match(lms, /issueCertificate/);

  const http = read("tests/integration/http-e2e-smoke.integration.test.ts");
  assert.match(http, /\/api\/health/);
  assert.match(http, /\/api\/auth\/login/);
  assert.match(http, /\/api\/auth\/logout/);
  assert.match(http, /\/api\/payments\/gateway\/bkash\/ipn/);
});
