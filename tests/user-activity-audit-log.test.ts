import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  humanizeRoutePath,
  inferDepartmentFromPath,
  parseDeviceSummary,
  sanitizeAuditMetadata,
  sanitizeTrackedPath,
} from "../src/lib/dashboard/activity-audit-utils";

function read(path: string) {
  return readFileSync(path, "utf8");
}

test("activity audit utils classify paths, strip sensitive params/keys, and summarize devices", () => {
  assert.equal(inferDepartmentFromPath("/dashboard/healthcare/appointments"), "HEALTHCARE");
  assert.equal(inferDepartmentFromPath("/dashboard/shopping/orders"), "COMMERCE");
  assert.equal(inferDepartmentFromPath("/courses/nutrition-101"), "LEARNING");
  assert.equal(inferDepartmentFromPath("/doctors"), "HEALTHCARE");
  assert.equal(inferDepartmentFromPath("/shop/herbal-tea"), "COMMERCE");
  assert.equal(inferDepartmentFromPath("/blogs"), "WEBSITE");
  assert.equal(inferDepartmentFromPath("/dashboard/payments"), "SYSTEM");

  assert.equal(humanizeRoutePath("/dashboard/healthcare/appointments"), "My Appointments");
  assert.equal(humanizeRoutePath("/dashboard/payments"), "Payments & Invoices");
  assert.equal(humanizeRoutePath("/dashboard/profile/security"), "Security & Sessions");

  assert.equal(
    sanitizeTrackedPath("/verify?token=secret123&view=email"),
    "/verify?view=email",
  );
  assert.equal(sanitizeTrackedPath("https://evil.example/phish"), null);

  assert.equal(
    parseDeviceSummary("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0 Safari/537.36"),
    "Chrome · Windows",
  );

  const details = sanitizeAuditMetadata({
    path: "/dashboard/payments",
    code: "HL-20261217-123",
    passwordHash: "must-strip",
    resetToken: "must-strip",
    sessionCookie: "must-strip",
    from: "PENDING",
    to: "CONFIRMED",
  });
  assert.equal(details.some((d) => /password|token|cookie/i.test(d.key)), false);
  assert.equal(details.some((d) => d.key === "Visited page" && d.value === "/dashboard/payments"), true);
  assert.equal(details.some((d) => d.key === "Reference code" && d.value === "HL-20261217-123"), true);
});

test("PAGE_VIEW audit enum, migration, tracking API, CSV export, and UI wiring exist cleanly", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read("prisma/migrations/20260913120000_audit_page_view/migration.sql");
  const validation = read("src/lib/audit/validation.ts");
  const track = read("src/app/api/dashboard/activity/track/route.ts");
  const exportRoute = read("src/app/api/dashboard/activity/export/route.ts");
  const panelShell = read("src/components/layout/panel-shell.tsx");
  const publicShell = read("src/components/layout/public-shell.tsx");
  const page = read("src/app/dashboard/activity/page.tsx");
  const explorer = read("src/components/dashboard/audit-activity-log.tsx");

  assert.match(schema, /\bPAGE_VIEW\b/);
  assert.match(migration, /ADD VALUE IF NOT EXISTS 'PAGE_VIEW'/);
  assert.match(validation, /"PAGE_VIEW"/);

  assert.match(track, /assertSameOrigin/);
  assert.match(track, /getCurrentSession/);
  assert.match(track, /action:\s*"PAGE_VIEW"/);

  assert.match(exportRoute, /getCurrentSession/);
  assert.match(exportRoute, /getUserFullAuditTrail/);
  assert.match(exportRoute, /text\/csv/);

  assert.match(panelShell, /<ActivityTracker surface=\{surface\} \/>/);
  assert.match(publicShell, /<ActivityTracker surface="public" \/>/);
  assert.match(page, /getUserFullAuditTrail/);
  assert.match(page, /<AuditActivityLog entries=\{trail\.entries\} \/>/);
  assert.match(explorer, /data-audit-explorer="true"/);
});
