import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { DEFAULT_WEBSITE_PAGES } from "../src/lib/cms/defaults";

function read(relPath: string): string {
  return fs.readFileSync(relPath, "utf8");
}

test("default Privacy Policy and Terms of Use remove launch-blocking legal placeholder and XSS vectors", () => {
  const privacy = DEFAULT_WEBSITE_PAGES.find((page) => page.slug === "privacy");
  const terms = DEFAULT_WEBSITE_PAGES.find((page) => page.slug === "terms");

  assert.ok(privacy, "Default privacy page must exist.");
  assert.ok(terms, "Default terms page must exist.");

  const legalSerialized = JSON.stringify({ privacy, terms });
  assert.doesNotMatch(
    legalSerialized.toLowerCase(),
    /must be reviewed by qualified legal counsel before client production launch/,
  );
  assert.doesNotMatch(legalSerialized.toLowerCase(), /<script|javascript:/);

  const privacyText = JSON.stringify(privacy.sections);
  assert.match(privacyText, /SSLCommerz/i);
  assert.match(privacyText, /bKash/i);
  assert.match(privacyText, /HttpOnly/i);

  const termsText = JSON.stringify(terms.sections);
  assert.match(termsText, /emergency medical care/i);
  assert.match(termsText, /Bangladesh/i);
});

test("seed safely upgrades legacy legal placeholders and completes DOC-0001 without fake portraits", () => {
  const seed = read("prisma/seed.ts");

  assert.match(seed, /pageSeed\.slug === "privacy" \|\| pageSeed\.slug === "terms"/);
  assert.match(seed, /legacyMarker/);

  assert.match(seed, /code:\s*"DOC-0001"/);
  assert.match(seed, /INITIAL_DOCTOR_QUALIFICATIONS/);
  assert.match(seed, /INITIAL_DOCTOR_QUALIFICATIONS_BN/);
  assert.match(seed, /INITIAL_DOCTOR_EXPERIENCE_YEARS/);
  assert.match(seed, /MBBS, MPH \(Lifestyle & Preventive Medicine\)/);
  assert.match(seed, /ownerExperienceYears/);
});

test("runtime CMS defaults and seed eliminate external Unsplash and Pexels hotlinks", () => {
  const defaults = read("src/lib/cms/defaults.ts");
  const seed = read("prisma/seed.ts");

  for (const source of [defaults, seed]) {
    assert.doesNotMatch(source, /(?:imageUrl|thumbnailUrl):\s*"https?:\/\//);
    assert.doesNotMatch(source, /photo-1\d{9,}/);
    assert.doesNotMatch(source, /images\.pexels\.com/);
  }

  assert.match(seed, /\/api\/media\/shop-starter-vitamin-d3\?v=11373/);
  assert.match(seed, /\/api\/media\/shop-starter-breakfast\?v=11373/);
  assert.match(seed, /\/api\/media\/shop-starter-resistance\?v=11373/);
  assert.match(seed, /\/api\/media\/course-01\?v=11372/);
  assert.match(seed, /\/api\/media\/course-04\?v=11372/);
  assert.match(seed, /\/api\/media\/course-06\?v=11372/);
});

test("seed publishes bilingual health/wellness courses with assignments and archives off-topic Linux demo cleanly", () => {
  const seed = read("prisma/seed.ts");

  assert.match(seed, /slug:\s*"healthy-habits-foundation"/);
  assert.match(seed, /slug:\s*"balanced-meal-basics"/);
  assert.match(seed, /slug:\s*"safe-home-movement"/);
  assert.match(seed, /7-Day Daily Habit Baseline & Reflection/);
  assert.match(seed, /Balanced Plate Weekly Meal & Grocery Plan/);
  assert.match(seed, /Safe Home Warm-Up & Recovery Routine Log/);
  assert.match(seed, /linux-devops-security-practical-bootcamp/);
  assert.match(seed, /status:\s*"ARCHIVED",\s*isFeatured:\s*false/);
  assert.doesNotMatch(seed, /prisma\.course\.(?:delete|deleteMany)/);
  assert.match(seed, /version:\s*3/);
});
