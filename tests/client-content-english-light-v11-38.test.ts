import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

test("V11.38 makes English and light the first-visit defaults without removing Bangla or dark mode", () => {
  const config = read("src/lib/i18n/config.ts");
  const layout = read("src/app/layout.tsx");
  const preferences = read("src/components/ui/preferences-menu.tsx");

  assert.match(config, /DEFAULT_LOCALE: Locale = "en"/);
  assert.match(config, /DEFAULT_THEME_PREFERENCE: ThemePreference = "light"/);
  assert.match(config, /value === "dark" \|\| value === "system" \? value : "light"/);
  assert.match(layout, /root\.dataset\.themePreference \|\| 'light'/);
  assert.match(layout, /root\.dataset\.locale \|\| 'en'/);
  assert.match(preferences, /onClick=\{\(\) => changeLocale\("bn"\)\}/);
  assert.match(preferences, /onClick=\{toggleTheme\}/);
  assert.match(preferences, /const nextTheme: "light" \| "dark"/);
});

test("V11.38 stores the client-approved Holy Life positioning and complete information architecture in CMS defaults", () => {
  const defaults = read("src/lib/cms/defaults.ts");

  for (const expected of [
    "An Integrated Health, Fitness & Wellness Platform",
    "Prevent. Progress. Prosper.",
    "Problem statement",
    "Holistic Health Assessment",
    "Integrated Medicine Consultation",
    "Nutrition & Weight Management",
    "Physical Fitness",
    "Mental Well-being",
    "Health Awareness",
    "Digital Health Support",
    "Why Holy Life?",
    "Who can join?",
    "Our vision",
    "Basic Package",
    "BDT 1,000/month",
    "Standard Package",
    "BDT 1,500/month",
    "Premium Package",
    "BDT 10,000/year",
    "Corporate Package",
  ]) {
    assert.match(defaults, new RegExp(expected.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }

  assert.match(defaults, /slug: "services"/);
  assert.match(defaults, /slug: "packages"/);
  assert.match(defaults, /showInHeader: false/);
  assert.match(defaults, /showInFooter: true/);
});

test("V11.38 keeps new client-approved CMS copy bilingual and adds structured package/service details", () => {
  const localizedDefaults = read("src/lib/i18n/default-cms.ts");
  const navigation = read("src/lib/i18n/navigation.ts");
  const queries = read("src/lib/cms/queries.ts");
  const renderer = read("src/components/cms/public-page-renderer.tsx");
  const css = read("src/app/globals.css");

  assert.match(localizedDefaults, /"Prevent\. Progress\. Prosper\.": "প্রতিরোধ করুন। অগ্রগতি করুন। সমৃদ্ধ হোন।"/);
  assert.match(localizedDefaults, /"Our services": "আমাদের সেবাসমূহ"/);
  assert.match(localizedDefaults, /"Basic Package": "বেসিক প্যাকেজ"/);
  assert.match(localizedDefaults, /"BDT 10,000\/year": "বছরে ১০,০০০ টাকা"/);
  assert.match(navigation, /Services: "সেবাসমূহ"/);
  assert.match(navigation, /Packages: "প্যাকেজসমূহ"/);
  assert.match(queries, /href: "\/services", label: "Services"/);
  assert.match(queries, /href: "\/packages", label: "Packages"/);
  assert.match(renderer, /className="cms-content-card-meta"/);
  assert.match(renderer, /className="cms-content-card-details"/);
  assert.match(css, /\.public-site \.cms-content-card-meta/);
  assert.match(css, /\.public-site \.cms-content-card-details/);
});

test("V11.38 migration updates only system CMS content additively and protects user-created routes", () => {
  const migration = read("prisma/migrations/20260904061000_v11_38_client_content_english_light/migration.sql");

  assert.match(migration, /website\.branding/);
  assert.match(migration, /An Integrated Health, Fitness & Wellness Platform/);
  assert.match(migration, /"slug" IN \('services','packages'\) AND "isSystem" = FALSE/);
  assert.match(migration, /v1138-page-services/);
  assert.match(migration, /v1138-page-packages/);
  assert.match(migration, /v1138-section-services-service-grid/);
  assert.match(migration, /v1138-section-packages-package-grid/);
  assert.match(migration, /"key" IN \('trust', 'departments', 'journey'\)/);
  assert.match(migration, /"key" IN \('values'\)/);
  assert.doesNotMatch(migration, /\bDROP\s+(?:TABLE|COLUMN|TYPE)\b/i);
  assert.doesNotMatch(migration, /\bTRUNCATE\b/i);
  assert.doesNotMatch(migration, /\bDELETE\s+FROM\b/i);
});
