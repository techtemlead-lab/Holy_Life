import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { DEFAULT_WEBSITE_THEME, WEBSITE_THEME_PRESETS } from "../src/lib/cms/defaults";
import { isAllowedSuperAdminPath } from "../src/lib/super-admin/route-policy";

test("Super Admin route allowlist permits only the 6 core modules plus Email SMTP and Payment gateways", () => {
  const allowed = [
    "/super-admin",
    "/super-admin/administration/roles",
    "/super-admin/administration/roles/custom-1",
    "/super-admin/settings",
    "/super-admin/payment-gateways",
    "/admin/healthcare/doctors",
    "/admin/healthcare/doctors/create",
    "/admin/healthcare/departments",
    "/admin/healthcare/schedules",
    "/admin/healthcare/appointments",
    "/admin/healthcare/appointments/all",
    "/admin/healthcare/appointments/pending",
    "/admin/healthcare/patients",
    "/admin/healthcare/patients/history",
    "/admin/healthcare/patients/records",
    "/admin/healthcare/programs",
    "/admin/healthcare/programs/live",
    "/admin/website/customize",
    "/admin/website/settings",
    "/admin/learning/courses",
    "/admin/learning/courses/create",
    "/admin/learning/enrollments",
    "/admin/commerce",
    "/admin/commerce/products",
    "/admin/commerce/orders",
    "/admin/commerce/coupons",
    "/admin/commerce/settings",
  ];
  for (const path of allowed) {
    assert.equal(isAllowedSuperAdminPath(path), true, `Expected ${path} to be allowed for Super Admin`);
  }

  const blocked = [
    "/super-admin/control/departments",
    "/super-admin/control/navigation",
    "/super-admin/departments/blog",
    "/super-admin/departments/healthcare",
    "/super-admin/security",
    "/super-admin/audit",
    "/super-admin/backup",
    "/super-admin/sms-gateway",
    "/super-admin/administration/admins",
    "/super-admin/administration/admins/create",
    "/super-admin/administration/admins/abc123",
    "/super-admin/administration/users",
    "/admin/blog",
    "/admin/website",
    "/admin/website/media",
    "/admin/website/blog",
    "/admin/website/blog/create",
    "/admin/healthcare/prescriptions",
    "/admin/healthcare/finance",
    "/admin/messages",
    "/admin/finance",
    "/admin/analytics",
    "/admin/audit",
    "/admin/operations/backups",
    "/admin/launch-readiness",
    "/admin/notifications",
    "/admin/settings",
    "/admin/payment-gateways",
    "/admin/learning/assessments",
    "/admin/learning/assignments",
    "/admin/learning/certificates",
  ];
  for (const path of blocked) {
    assert.equal(isAllowedSuperAdminPath(path), false, `Expected ${path} to be blocked for Super Admin`);
  }
});

test("Public website theme defaults, presets, picker, and RootLayout CSS injection are wired cleanly", () => {
  assert.equal(DEFAULT_WEBSITE_THEME.preset, "emerald");
  assert.equal(WEBSITE_THEME_PRESETS.length, 6);
  for (const preset of WEBSITE_THEME_PRESETS) {
    assert.match(preset.theme.primaryColor, /^#[0-9a-f]{6}$/i);
    assert.match(preset.theme.primaryHoverColor, /^#[0-9a-f]{6}$/i);
    assert.match(preset.theme.accentColor, /^#[0-9a-f]{6}$/i);
    assert.match(preset.theme.backgroundColor, /^#[0-9a-f]{6}$/i);
    assert.match(preset.theme.surfaceColor, /^#[0-9a-f]{6}$/i);
  }

  const layout = readFileSync("src/app/layout.tsx", "utf8");
  assert.match(layout, /holy-life-site-theme/);
  assert.match(layout, /buildDynamicThemeCss/);

  const settingsPage = readFileSync("src/app/admin/website/settings/page.tsx", "utf8");
  assert.match(settingsPage, /WebsiteThemePicker/);

  const saSettings = readFileSync("src/app/super-admin/settings/page.tsx", "utf8");
  assert.match(saSettings, /focus="email"/);

  const proxy = readFileSync("src/proxy.ts", "utf8");
  assert.match(proxy, /REQUEST_PATHNAME_HEADER = "x-pathname"/);
});
