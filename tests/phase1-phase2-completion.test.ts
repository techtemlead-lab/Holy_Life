import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("website branding supports WhatsApp, clinic map embed, and logo URL with Contact CTA", () => {
  const types = read("src/lib/cms/types.ts");
  const defaults = read("src/lib/cms/defaults.ts");
  const queries = read("src/lib/cms/queries.ts");
  const api = read("src/app/api/admin/website/settings/route.ts");
  const settingsPage = read("src/app/admin/website/settings/page.tsx");
  const renderer = read("src/components/cms/public-page-renderer.tsx");

  assert.match(types, /whatsappNumber\?: string;/);
  assert.match(types, /mapEmbedUrl\?: string;/);
  assert.match(types, /logoUrl\?: string;/);
  assert.match(defaults, /logoUrl:\s*"\/holy-life-logo-hd\.png"/);
  assert.match(queries, /whatsappNumber:/);
  assert.match(queries, /mapEmbedUrl:/);
  assert.match(api, /normalizeWhatsAppPhone/);
  assert.match(api, /ALLOWED_MAP_HOSTS/);
  assert.match(settingsPage, /name="whatsappNumber"/);
  assert.match(settingsPage, /name="mapEmbedUrl"/);
  assert.match(settingsPage, /name="logoUrl"/);
  assert.match(renderer, /Chat on WhatsApp/);
  assert.match(renderer, /maps\.google\.com\/maps/);
  assert.match(renderer, /Open in Google Maps/);
});

test("dedicated About Dr. Kawsar Ahmed page and /about founder highlight exist", () => {
  const founderPage = read("src/app/about-dr-kawsar-ahmed/page.tsx");
  const dynamicPage = read("src/app/[slug]/page.tsx");

  assert.match(founderPage, /About Dr\. Kawsar Ahmed/);
  assert.match(founderPage, /Book Consultation/);
  assert.match(founderPage, /Weekly consultation schedule/);
  assert.match(founderPage, /Preventive Healthcare/);
  assert.match(dynamicPage, /slug === "about"/);
  assert.match(dynamicPage, /\/about-dr-kawsar-ahmed/);
});

test("public wellness programs list, detail enrollment page, goal support, and 5 flagship seeds exist", () => {
  const listPage = read("src/app/programs/page.tsx");
  const detailPage = read("src/app/programs/[slug]/page.tsx");
  const enrollRoute = read("src/app/api/dashboard/healthcare/programs/[programId]/enroll/route.ts");
  const seed = read("prisma/seed.ts");

  assert.match(listPage, /Available programs/);
  assert.match(listPage, /\/programs\/\$\{encodeURIComponent\(program\.slug\)\}/);
  assert.match(detailPage, /\/api\/dashboard\/healthcare\/programs\/\$\{program\.id\}\/enroll/);
  assert.match(detailPage, /name="goal"/);
  assert.match(enrollRoute, /form\.get\("goal"\)/);

  for (const slug of [
    "holistic-health-assessment",
    "weight-management-program",
    "diabetes-control-program",
    "hypertension-control-program",
    "fitness-wellbeing-transformation",
  ]) {
    assert.match(seed, new RegExp(slug), `seed.ts should include ${slug}`);
  }
});

test("prescription library manage page is linked from Prescriptions and Pad with safe returnTo", () => {
  const rxList = `${read("src/app/admin/healthcare/prescriptions/page.tsx")}\n${read("src/components/clinical/prescriptions-workspace.tsx")}`;
  const rxPad = read("src/app/admin/healthcare/prescriptions/library/page.tsx");
  const managePage = read("src/app/admin/healthcare/prescriptions/library/manage/page.tsx");
  const api = read("src/app/api/admin/healthcare/prescriptions/library/route.ts");

  assert.match(rxList, /href="\/admin\/healthcare\/prescriptions\/library\/manage"/);
  assert.match(rxPad, /href="\/admin\/healthcare\/prescriptions\/library\/manage"/);
  assert.match(managePage, /name="returnTo"/);
  assert.match(managePage, /rx-manage-jumpbar/);
  assert.match(managePage, /rx-manage-pair-grid/);
  assert.match(api, /ALLOWED_RETURN_PATHS/);
});

test("patient portal support includes direct WhatsApp CTA", () => {
  const supportPage = read("src/app/dashboard/support/page.tsx");
  assert.match(supportPage, /getWebsiteBranding/);
  assert.match(supportPage, /buildWhatsAppClickToChatUrl/);
  assert.match(supportPage, /Chat on WhatsApp/);
});

test("commerce emits automated low-stock notifications and shows stock alert strip", () => {
  const alerts = read("src/lib/commerce/stock-alerts.ts");
  const service = read("src/lib/commerce/service.ts");
  const inventory = read("src/app/admin/commerce/products/inventory/page.tsx");

  assert.match(alerts, /export async function notifyLowStockVariants/);
  assert.match(alerts, /low-stock:\$\{item\.variantId\}/);
  assert.match(alerts, /createDashboardNotification/);
  assert.match(service, /notifyLowStockVariants/);
  assert.match(inventory, /Out of stock/);
  assert.match(inventory, /Low stock alerts/);
  assert.match(inventory, /Stock alert:/);
});

test("file backup policy is documented in admin/super-admin UI and staged in offsite-backup.sh", () => {
  const backupScript = read("ops/backup/offsite-backup.sh");
  const adminBackup = read("src/app/admin/operations/backups/page.tsx");
  const superBackup = read("src/app/super-admin/backup/page.tsx");

  assert.ok(!backupScript.includes("\r\n"), "offsite-backup.sh must keep LF line endings");
  assert.match(backupScript, /UPLOAD_BACKUP_DIR/);
  assert.match(backupScript, /"filesIncluded":/);
  assert.match(adminBackup, /File backup policy/);
  assert.match(superBackup, /File backup policy/);
});
