import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {
  LAUNCH_ACCEPTANCE_GATES,
  acceptedLaunchGateCount,
  launchAcceptanceNote,
  parseLaunchAcceptance,
  withLaunchAcceptanceUpdate,
} from "../src/lib/launch/validation";
import {
  evidenceCheck,
  paymentGatewayLaunchChecks,
  readinessSummary,
} from "../src/lib/launch/status";

test("launch acceptance defaults every gate to pending", () => {
  const state = parseLaunchAcceptance(null);
  assert.equal(acceptedLaunchGateCount(state), 0);
  for (const gate of LAUNCH_ACCEPTANCE_GATES) {
    assert.equal(state[gate.key].status, "PENDING");
  }
});

test("launch acceptance preserves only supported values", () => {
  const state = parseLaunchAcceptance({
    paymentSandbox: {
      status: "PASSED",
      updatedAt: "2026-08-09T10:00:00.000Z",
      updatedBy: "Owner",
      note: "Verified.",
    },
    clinicalBrowser: {
      status: "UNKNOWN",
    },
  });

  assert.equal(state.paymentSandbox.status, "PASSED");
  assert.equal(state.clinicalBrowser.status, "PENDING");
});

test("launch acceptance update is immutable and counted", () => {
  const initial = parseLaunchAcceptance(null);
  const updated = withLaunchAcceptanceUpdate(initial, {
    key: "paymentSandbox",
    status: "PASSED",
    updatedAt: "2026-08-09T10:00:00.000Z",
    updatedBy: "Owner",
    note: null,
  });

  assert.equal(initial.paymentSandbox.status, "PENDING");
  assert.equal(updated.paymentSandbox.status, "PASSED");
  assert.equal(acceptedLaunchGateCount(updated), 1);
});

test("launch acceptance note rejects over-limit text", () => {
  assert.throws(() => launchAcceptanceNote("x".repeat(501)), /500 characters/);
});

test("evidenceCheck blocks missing and stale evidence", () => {
  const missing = evidenceCheck({
    key: "backup",
    label: "Backup",
    date: null,
    maxAgeHours: 36,
    missingDetail: "missing",
    staleDetail: (hours) => `stale ${hours}`,
  });
  assert.equal(missing.status, "BLOCK");

  const stale = evidenceCheck({
    key: "backup",
    label: "Backup",
    date: new Date("2026-08-01T00:00:00.000Z"),
    maxAgeHours: 36,
    missingDetail: "missing",
    staleDetail: (hours) => `stale ${hours}`,
  });
  assert.equal(stale.status, "BLOCK");
});

test("readinessSummary never marks ready while manual gates remain", () => {
  const state = parseLaunchAcceptance(null);
  const summary = readinessSummary(
    [
      {
        key: "https",
        label: "HTTPS",
        detail: "ok",
        status: "PASS",
        group: "CONFIGURATION",
      },
    ],
    state,
  );

  assert.equal(summary.blockers, 0);
  assert.equal(summary.manualPending, LAUNCH_ACCEPTANCE_GATES.length);
  assert.equal(summary.ready, false);
});

test("readinessSummary becomes ready only with zero blockers and all manual gates accepted", () => {
  let state = parseLaunchAcceptance(null);
  for (const gate of LAUNCH_ACCEPTANCE_GATES) {
    state = withLaunchAcceptanceUpdate(state, {
      key: gate.key,
      status: "PASSED",
      updatedAt: "2026-08-09T10:00:00.000Z",
      updatedBy: "Owner",
      note: null,
    });
  }

  const summary = readinessSummary(
    [
      {
        key: "https",
        label: "HTTPS",
        detail: "ok",
        status: "PASS",
        group: "CONFIGURATION",
      },
      {
        key: "messaging",
        label: "Messaging",
        detail: "optional",
        status: "WARN",
        group: "CONFIGURATION",
      },
    ],
    state,
  );

  assert.equal(summary.blockers, 0);
  assert.equal(summary.manualPending, 0);
  assert.equal(summary.ready, true);
});

function allPassedAcceptance() {
  let state = parseLaunchAcceptance(null);
  for (const gate of LAUNCH_ACCEPTANCE_GATES) {
    state = withLaunchAcceptanceUpdate(state, {
      key: gate.key,
      status: "PASSED",
      updatedAt: "2026-08-09T10:00:00.000Z",
      updatedBy: "Owner",
      note: null,
    });
  }
  return state;
}

test("paymentGatewayLaunchChecks fails closed when PAYMENT_GATEWAY_MODE=disabled", () => {
  const checks = paymentGatewayLaunchChecks({
    mode: "disabled",
    sslCommerzAvailable: true,
    sslCommerzEnvironment: "live",
    bkashAvailable: true,
    bkashEnvironment: "live",
  });

  assert.equal(checks.length, 2);
  assert.equal(checks.every((check) => check.status === "BLOCK"), true);
  assert.equal(readinessSummary(checks, allPassedAcceptance()).ready, false);
});

test("paymentGatewayLaunchChecks allows launching with SSLCOMMERZ live only", () => {
  const checks = paymentGatewayLaunchChecks({
    mode: "sslcommerz",
    sslCommerzAvailable: true,
    sslCommerzEnvironment: "live",
    bkashAvailable: false,
    bkashEnvironment: "sandbox",
  });

  const sslCheck = checks.find((check) => check.key === "payment-gateway-sslcommerz");
  const bkashCheck = checks.find((check) => check.key === "payment-gateway-bkash");
  assert.equal(sslCheck?.status, "PASS");
  assert.equal(bkashCheck?.status, "WARN");

  const summary = readinessSummary(checks, allPassedAcceptance());
  assert.equal(summary.blockers, 0);
  assert.equal(summary.warnings, 1);
  assert.equal(summary.ready, true);

  const sandboxBlocked = paymentGatewayLaunchChecks({
    mode: "sslcommerz",
    sslCommerzAvailable: true,
    sslCommerzEnvironment: "sandbox",
    bkashAvailable: false,
    bkashEnvironment: "sandbox",
  });
  assert.equal(readinessSummary(sandboxBlocked, allPassedAcceptance()).ready, false);

  const missingCreds = paymentGatewayLaunchChecks({
    mode: "sslcommerz",
    sslCommerzAvailable: false,
    sslCommerzEnvironment: "live",
    bkashAvailable: false,
    bkashEnvironment: "sandbox",
  });
  assert.equal(readinessSummary(missingCreds, allPassedAcceptance()).ready, false);
});

test("paymentGatewayLaunchChecks allows launching with bKash live only", () => {
  const checks = paymentGatewayLaunchChecks({
    mode: "bkash",
    sslCommerzAvailable: false,
    sslCommerzEnvironment: "sandbox",
    bkashAvailable: true,
    bkashEnvironment: "live",
  });

  const sslCheck = checks.find((check) => check.key === "payment-gateway-sslcommerz");
  const bkashCheck = checks.find((check) => check.key === "payment-gateway-bkash");
  assert.equal(sslCheck?.status, "WARN");
  assert.equal(bkashCheck?.status, "PASS");

  const summary = readinessSummary(checks, allPassedAcceptance());
  assert.equal(summary.blockers, 0);
  assert.equal(summary.warnings, 1);
  assert.equal(summary.ready, true);

  const sandboxBlocked = paymentGatewayLaunchChecks({
    mode: "bkash",
    sslCommerzAvailable: false,
    sslCommerzEnvironment: "sandbox",
    bkashAvailable: true,
    bkashEnvironment: "sandbox",
  });
  assert.equal(readinessSummary(sandboxBlocked, allPassedAcceptance()).ready, false);

  const missingCreds = paymentGatewayLaunchChecks({
    mode: "bkash",
    sslCommerzAvailable: false,
    sslCommerzEnvironment: "sandbox",
    bkashAvailable: false,
    bkashEnvironment: "live",
  });
  assert.equal(readinessSummary(missingCreds, allPassedAcceptance()).ready, false);
});

test("paymentGatewayLaunchChecks requires both providers live when PAYMENT_GATEWAY_MODE=both", () => {
  const readyChecks = paymentGatewayLaunchChecks({
    mode: "both",
    sslCommerzAvailable: true,
    sslCommerzEnvironment: "live",
    bkashAvailable: true,
    bkashEnvironment: "live",
  });
  assert.equal(readinessSummary(readyChecks, allPassedAcceptance()).ready, true);

  const bkashSandbox = paymentGatewayLaunchChecks({
    mode: "both",
    sslCommerzAvailable: true,
    sslCommerzEnvironment: "live",
    bkashAvailable: true,
    bkashEnvironment: "sandbox",
  });
  assert.equal(readinessSummary(bkashSandbox, allPassedAcceptance()).ready, false);

  const sslMissing = paymentGatewayLaunchChecks({
    mode: "both",
    sslCommerzAvailable: false,
    sslCommerzEnvironment: "live",
    bkashAvailable: true,
    bkashEnvironment: "live",
  });
  assert.equal(readinessSummary(sslMissing, allPassedAcceptance()).ready, false);
});

test("launchReadinessSnapshot wires PAYMENT_GATEWAY_MODE into paymentGatewayLaunchChecks", () => {
  const queries = fs.readFileSync("src/lib/launch/queries.ts", "utf8");
  assert.match(queries, /paymentGatewayLaunchChecks\(/);
  assert.match(queries, /mode:\s*paymentGatewayConfig\.mode/);
});
