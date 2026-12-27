import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  DEFAULT_SITE_CONTENT,
  SITE_CONTENT_SECTION_KEYS,
  mergeSiteContent,
} from "../src/lib/cms/site-content";
import { SUGGESTED_PUBLIC_NAV_LINKS } from "../src/lib/navigation/public-navbar";
import { localizePublicNavigationLabel } from "../src/lib/i18n/navigation";

const read = (filePath: string) => readFileSync(filePath, "utf8");

test("ourServices is registered in SITE_CONTENT_SECTION_KEYS with 8 bilingual services", () => {
  assert.ok(SITE_CONTENT_SECTION_KEYS.includes("ourServices"));
  assert.equal(DEFAULT_SITE_CONTENT.ourServices.menuLabel.en, "Our Services");
  assert.equal(DEFAULT_SITE_CONTENT.ourServices.menuLabel.bn, "আমাদের সেবাসমূহ");
  assert.equal(DEFAULT_SITE_CONTENT.ourServices.heroImage, "/home-hero-clinic.jpg");
  assert.equal(DEFAULT_SITE_CONTENT.ourServices.services.length, 8);
  const serviceIds = DEFAULT_SITE_CONTENT.ourServices.services.map((s) => s.id);
  for (const requiredId of [
    "online-appointment",
    "telemedicine-support",
    "ecommerce-support",
    "course-support",
  ]) {
    assert.ok(serviceIds.includes(requiredId), `Expected core service ${requiredId}`);
  }
  assert.deepEqual(serviceIds.slice(0, 4), [
    "online-appointment",
    "telemedicine-support",
    "ecommerce-support",
    "course-support",
  ]);
  assert.ok(DEFAULT_SITE_CONTENT.ourServices.careJourneySteps.length >= 4);
  assert.ok(DEFAULT_SITE_CONTENT.ourServices.whoWeServeItems.length >= 6);
  for (const svc of DEFAULT_SITE_CONTENT.ourServices.services) {
    assert.ok(svc.title.en && svc.title.bn);
    assert.ok(svc.highlights.length >= 3);
  }
});

test("mergeSiteContent merges partial ourServices overrides and sanitizes links", () => {
  const merged = mergeSiteContent({
    ourServices: {
      menuLabel: { en: "Services", bn: "সেবাসমূহ" },
      primaryCtaHref: "javascript:alert(1)",
      heroImage: "http://insecure.example/x.jpg",
      stats: [],
      services: [
        {
          id: "custom-svc",
          icon: "heart",
          category: { en: "Care", bn: "সেবা" },
          title: { en: "Custom Service", bn: "কাস্টম সেবা" },
          description: { en: "Custom description", bn: "বর্ণনা" },
          highlights: [{ en: "Bullet 1", bn: "পয়েন্ট ১" }],
          ctaLabel: { en: "Book", bn: "বুক করুন" },
          ctaHref: "//evil.example/book",
        },
      ],
    },
  });

  assert.equal(merged.ourServices.menuLabel.en, "Services");
  assert.equal(merged.ourServices.primaryCtaHref, DEFAULT_SITE_CONTENT.ourServices.primaryCtaHref);
  assert.equal(merged.ourServices.heroImage, DEFAULT_SITE_CONTENT.ourServices.heroImage);
  assert.deepEqual(merged.ourServices.stats, []);
  assert.equal(merged.ourServices.services.length, 1);
  assert.equal(merged.ourServices.services[0]?.ctaHref, "/appointment");
});

test("Our Services is wired into public header navigation, defaults, and sitemap", () => {
  assert.equal(localizePublicNavigationLabel("bn", "Our Services"), "আমাদের সেবাসমূহ");
  assert.ok(
    SUGGESTED_PUBLIC_NAV_LINKS.some(
      (link) => link.href === "/services" && link.label === "Our Services",
    ),
  );

  const queries = read("src/lib/cms/queries.ts");
  assert.match(queries, /\{ href: "\/services", label: "Our Services" \}/);
  assert.match(queries, /!header\.some\(\(item\) => item\.href === "\/services"\)/);

  const defaults = read("src/lib/cms/defaults.ts");
  assert.match(defaults, /slug: "services"[\s\S]*?navigationLabel: "Our Services"[\s\S]*?showInHeader: true/);

  const shell = read("src/components/layout/public-shell.tsx");
  assert.match(shell, /item\.href === "\/services"/);
  assert.match(shell, /siteContent\.ourServices\.menuLabel/);

  const sitemap = read("src/app/sitemap.ts");
  assert.match(sitemap, /path: "\/services"/);
});

test("Public /services route renders dot-free OurServicesView and Admin customizer exposes ourServices tab", () => {
  const dynamicPage = read("src/app/[slug]/page.tsx");
  assert.match(dynamicPage, /slug === "services"/);
  assert.match(dynamicPage, /OurServicesView/);

  const view = read("src/components/public/our-services-view.tsx");
  assert.doesNotMatch(view, /0\.75px/);
  assert.match(view, /services\.services\.map/);
  assert.match(view, /careJourneySteps/);
  assert.match(view, /whoWeServeItems/);

  const customizePage = read("src/app/admin/website/customize/page.tsx");
  assert.match(customizePage, /"ourServices"/);

  const preview = read("src/components/cms/website-customizer-preview.tsx");
  assert.match(preview, /activeTab === "ourServices"/);

  const workspace = read("src/components/cms/website-customizer-workspace.tsx");
  assert.match(workspace, /id:\s*"ourServices"/);
  assert.match(workspace, /activeTab === "ourServices"/);

  const websiteAdmin = read("src/app/admin/website/page.tsx");
  assert.match(websiteAdmin, /customize\?tab=ourServices/);

  const pageEditor = read("src/app/admin/website/pages/[pageId]/page.tsx");
  assert.match(pageEditor, /customize\?tab=ourServices/);
});
