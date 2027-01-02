import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { adminNavigation, superAdminNavigation } from "../src/config/navigation";
import { permissionsForAdminPath } from "../src/lib/rbac/navigation";
import {
  DEFAULT_SITE_CONTENT,
  mergeSiteContent,
  pickLocalized,
  sanitizeSiteHref,
  sanitizeSiteImageUrl,
} from "../src/lib/cms/site-content";

const read = (path: string) => readFileSync(path, "utf8");

test("site content sanitizers protect URLs and merge partial overrides cleanly", () => {
  assert.equal(sanitizeSiteHref("/shop"), "/shop");
  assert.equal(sanitizeSiteHref("https://example.com/page"), "https://example.com/page");
  assert.equal(sanitizeSiteHref("javascript:alert(1)", "/"), "/");
  assert.equal(sanitizeSiteHref("//evil.com", "/"), "/");

  assert.equal(sanitizeSiteImageUrl("/home/service-doctor.jpg"), "/home/service-doctor.jpg");
  assert.equal(sanitizeSiteImageUrl("https://cdn.example.com/banner.webp"), "https://cdn.example.com/banner.webp");
  assert.equal(sanitizeSiteImageUrl("data:image/svg+xml,<svg/>", "/fallback.jpg"), "/fallback.jpg");
  assert.equal(sanitizeSiteImageUrl("http://insecure.example/x.jpg", "/fallback.jpg"), "/fallback.jpg");

  assert.equal(pickLocalized("en", { en: "Hello", bn: "হ্যালো" }), "Hello");
  assert.equal(pickLocalized("bn", { en: "Hello", bn: "হ্যালো" }), "হ্যালো");
  assert.equal(pickLocalized("bn", { en: "Hello", bn: "" }), "Hello");

  const merged = mergeSiteContent({
    productsSection: {
      title: { en: "Wellness Store Picks", bn: "সেরা পণ্যসমূহ" },
    },
    floatingConsult: {
      enabled: false,
    },
  });
  assert.equal(merged.productsSection.title.en, "Wellness Store Picks");
  assert.equal(merged.productsSection.title.bn, "সেরা পণ্যসমূহ");
  assert.equal(merged.productsSection.kicker.en, DEFAULT_SITE_CONTENT.productsSection.kicker.en);
  assert.equal(merged.floatingConsult.enabled, false);
  assert.equal(merged.heroSlides.length, 3);
});

test("website customizer API routes enforce origin, permissions, cache invalidation, and audit logging", () => {
  const api = read("src/app/api/admin/website/customizer/route.ts");
  assert.match(api, /assertSameOrigin\(request\)/);
  assert.match(api, /website\.cms\.content\.edit/);
  assert.match(api, /writeAuditLog\(/);
  assert.match(api, /reset-section/);

  const upload = read("src/app/api/admin/website/customizer/upload/route.ts");
  assert.match(upload, /assertSameOrigin\(request\)/);
  assert.match(upload, /website\.cms\.content\.edit/);
  assert.match(upload, /persistPublicManagedImage/);
  assert.match(upload, /writeAuditLog\(/);

  const service = read("src/lib/cms/site-content-service.ts");
  assert.match(service, /invalidateCacheTags/);
  assert.match(service, /revalidatePath\("\/", "layout"\)/);
  assert.match(service, /website\.content/);
});

test("homepage, footer, auth shell, and inner pages consume getWebsiteContent", () => {
  for (const file of [
    "src/components/cms/public-page-renderer.tsx",
    "src/components/home/home-experience.tsx",
    "src/components/layout/public-shell.tsx",
    "src/components/auth/auth-shell.tsx",
    "src/app/shop/page.tsx",
    "src/app/courses/page.tsx",
    "src/app/our-expertise/page.tsx",
    "src/app/appointment/page.tsx",
    "src/app/blog/page.tsx",
    "src/app/about-dr-kawsar-ahmed/page.tsx",
  ]) {
    const content = read(file);
    assert.match(content, /getWebsiteContent\(/, `${file} must read dynamic website content`);
  }

  const customizePage = read("src/app/admin/website/customize/page.tsx");
  assert.match(customizePage, /WebsiteCustomizerWorkspace/);
  assert.match(read("src/app/admin/website/page.tsx"), /\/admin\/website\/customize/);
  assert.match(read("src/app/admin/website/settings/page.tsx"), /\/admin\/website\/customize/);
  assert.match(read("src/app/super-admin/control/public-site/page.tsx"), /\/admin\/website\/customize/);
});

test("Customize texts & images appears in Admin menu and under Website & theme in Super Admin menu with edit permission", () => {
  const inAdmin = adminNavigation.find((item) => item.id === "admin-website-customize");
  assert.ok(inAdmin, "Expected admin-website-customize in adminNavigation");
  assert.equal(inAdmin.href, "/admin/website/customize");

  const websiteGroup = superAdminNavigation.find((item) => item.id === "super-admin-website");
  assert.ok(websiteGroup, "Expected super-admin-website group in superAdminNavigation");
  const inSuperAdmin = websiteGroup.children?.find((item) => item.id === "admin-website-customize");
  assert.ok(inSuperAdmin, "Expected admin-website-customize under Website & theme in superAdminNavigation");
  assert.equal(inSuperAdmin.href, "/admin/website/customize");

  assert.deepEqual(permissionsForAdminPath("/admin/website/customize"), ["website.cms.content.edit"]);
});

test("website customizer includes real-time Desktop/Mobile EN/BN live preview for all 10 tabs", () => {
  const preview = read("src/components/cms/website-customizer-preview.tsx");
  for (const tab of [
    "heroSlides",
    "quickSection",
    "concernsSection",
    "sectionHeadings",
    "trustSection",
    "howItWorksSection",
    "faqSection",
    "closingAndFloating",
    "footerAndAuth",
    "pageHeaders",
  ]) {
    assert.match(preview, new RegExp(`activeTab === "${tab}"`), `Preview must handle ${tab}`);
  }
  assert.match(preview, /desktop/);
  assert.match(preview, /mobile/);
  assert.match(preview, /hasUnsavedChanges/);
  assert.match(preview, /previewLocale/);

  const workspace = read("src/components/cms/website-customizer-workspace.tsx");
  assert.match(workspace, /<WebsiteCustomizerPreview/);
  assert.match(workspace, /"split"/);
  assert.match(workspace, /"edit"/);
  assert.match(workspace, /"preview"/);
});
