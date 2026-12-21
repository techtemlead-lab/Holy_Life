import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  DEFAULT_APPLICATION_SETTINGS,
  sanitizeBannerHref,
  sanitizeBannerTone,
} from "../src/lib/settings/runtime";

const read = (path: string) => readFileSync(path, "utf8");

test("runtime settings expose all 6 switches and announcement banner safely", () => {
  assert.equal(DEFAULT_APPLICATION_SETTINGS.memberRegistrationEnabled, true);
  assert.equal(DEFAULT_APPLICATION_SETTINGS.supportTicketsEnabled, true);
  assert.equal(DEFAULT_APPLICATION_SETTINGS.wellnessSelfEnrollmentEnabled, true);
  assert.equal(DEFAULT_APPLICATION_SETTINGS.publicAppointmentsEnabled, true);
  assert.equal(DEFAULT_APPLICATION_SETTINGS.storeCheckoutEnabled, true);
  assert.equal(DEFAULT_APPLICATION_SETTINGS.courseEnrollmentEnabled, true);
  assert.equal(DEFAULT_APPLICATION_SETTINGS.announcementBannerEnabled, false);
  assert.equal(DEFAULT_APPLICATION_SETTINGS.announcementBannerTone, "info");

  assert.equal(sanitizeBannerHref("/appointment"), "/appointment");
  assert.equal(sanitizeBannerHref("/programs?featured=1"), "/programs?featured=1");
  assert.equal(sanitizeBannerHref(""), "");
  assert.equal(sanitizeBannerHref("https://evil.example"), "");
  assert.equal(sanitizeBannerHref("//evil.example"), "");
  assert.equal(sanitizeBannerHref("javascript:alert(1)"), "");

  assert.equal(sanitizeBannerTone("warning"), "warning");
  assert.equal(sanitizeBannerTone("success"), "success");
  assert.equal(sanitizeBannerTone("invalid"), "info");
});

test("super-admin settings API enforces origin, owner check, audit log, and safe reset", () => {
  const api = read("src/app/api/super-admin/settings/route.ts");
  assert.match(api, /assertSameOrigin\(request\)/);
  assert.match(api, /session\.user\.isSuperAdmin/);
  assert.match(api, /writeAuditLog\(/);
  assert.match(api, /section === "features"/);
  assert.match(api, /section === "banner"/);
  assert.match(api, /section === "reset"/);
  assert.match(api, /sanitizeBannerHref/);

  const adminApi = read("src/app/api/admin/settings/route.ts");
  assert.match(adminApi, /applicationRuntimeSettings\(\)/);
  assert.match(adminApi, /\.\.\.existing/);

  const brandApi = read("src/app/api/admin/website/settings/route.ts");
  assert.match(brandApi, /resolveBrandReturnTo/);
  assert.match(brandApi, /writeAuditLog\(/);
  assert.match(brandApi, /"WebsiteBranding"/);
});

test("public routes and header enforce module switches and announcement banner", () => {
  const book = read("src/app/api/appointments/book/route.ts");
  const checkout = read("src/app/api/commerce/checkout/route.ts");
  const enroll = read("src/app/api/learning/enroll/route.ts");
  const shell = read("src/components/layout/public-shell.tsx");

  assert.match(book, /publicAppointmentsEnabled/);
  assert.match(checkout, /storeCheckoutEnabled/);
  assert.match(enroll, /courseEnrollmentEnabled/);
  assert.match(shell, /announcementBannerEnabled/);
  assert.match(shell, /data-public-announcement-banner="true"/);
});

test("super-admin settings page and workspace expose 4 interactive tabs and audit log", () => {
  const page = read("src/app/super-admin/settings/page.tsx");
  const workspace = read("src/components/super-admin/super-admin-settings-workspace.tsx");

  assert.match(page, /requireSuperAdminSession\("\/super-admin\/settings"\)/);
  assert.match(page, /<SuperAdminSettingsWorkspace/);
  assert.match(workspace, /id: "features"/);
  assert.match(workspace, /id: "banner"/);
  assert.match(workspace, /id: "branding"/);
  assert.match(workspace, /id: "system"/);
  assert.match(workspace, /role="switch"/);
  assert.match(workspace, /Live public header preview/);
  assert.match(workspace, /Recent settings changes/);
});
