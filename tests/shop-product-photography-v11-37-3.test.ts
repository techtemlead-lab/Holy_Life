import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const manifest = JSON.parse(
  readFileSync("scripts/uat-dataset/shop-product-media-sources-v11-37-3.json", "utf8"),
) as {
  purpose: string;
  mappingPolicy: string;
  assets: Array<{
    key: string;
    category: string;
    productSlug: string;
    productName: string;
    source: string;
    sourcePage: string;
    photoId: string;
    downloadUrl: string;
    license: string;
    licenseUrl: string;
    runtimeStorage: string;
    width: number;
    height: number;
    altText: string;
  }>;
};

const migration = readFileSync(
  "prisma/migrations/20260904052000_v11_37_3_shop_product_photography/migration.sql",
  "utf8",
);
const productCard = readFileSync("src/components/commerce/product-card.tsx", "utf8");

const uatSlugs = [
  "daily-omega-balance",
  "vitamin-d3-essentials",
  "magnesium-evening-support",
  "plant-protein-blend",
  "high-fiber-oats-mix",
  "natural-peanut-butter",
  "green-tea-tulsi-blend",
  "electrolyte-hydration-mix",
  "resistance-band-set",
  "yoga-mobility-mat",
  "foam-recovery-roller",
  "digital-kitchen-scale",
  "smart-body-weight-scale",
  "automatic-blood-pressure-monitor",
  "insulated-water-bottle",
  "meal-prep-container-set",
  "sleep-eye-mask",
  "aroma-relaxation-diffuser",
  "herbal-bedtime-infusion",
  "posture-support-cushion",
  "walking-support-insoles",
  "reusable-fitness-shaker",
  "low-sodium-spice-mix",
  "chia-flax-seed-mix",
  "date-nut-energy-bites",
  "sugar-free-cocoa-mix",
  "heart-healthy-mixed-nuts",
  "daily-habit-journal",
  "portion-control-plate",
  "compact-step-counter",
];

const starterSlugs = [
  "daily-wellness-starter-pack",
  "healthy-breakfast-box",
  "recovery-resistance-band",
];

const expectedKeys = [
  ...Array.from({ length: 30 }, (_, index) => `shop-product-${String(index + 1).padStart(2, "0")}`),
  "shop-starter-vitamin-d3",
  "shop-starter-breakfast",
  "shop-starter-resistance",
];

test("V11.37.3 gives all managed shop products one-to-one relevant licensed photography", () => {
  assert.equal(manifest.assets.length, 33);
  assert.deepEqual(manifest.assets.map((asset) => asset.key), expectedKeys);
  assert.deepEqual(manifest.assets.slice(0, 30).map((asset) => asset.productSlug), uatSlugs);
  assert.deepEqual(manifest.assets.slice(30).map((asset) => asset.productSlug), starterSlugs);
  assert.equal(new Set(manifest.assets.map((asset) => asset.photoId)).size, 33);
  assert.equal(new Set(manifest.assets.map((asset) => asset.downloadUrl)).size, 33);

  for (const asset of manifest.assets) {
    assert.equal(asset.category, "shop-product");
    assert.equal(asset.source, "Pexels");
    assert.match(asset.sourcePage, /^https:\/\/www\.pexels\.com\/photo\/\d+\/$/);
    assert.match(asset.downloadUrl, /^https:\/\/images\.pexels\.com\/photos\/\d+\/pexels-photo-\d+\.jpeg\?/);
    assert.equal(asset.license, "Pexels License");
    assert.equal(asset.licenseUrl, "https://www.pexels.com/license/");
    assert.equal(asset.runtimeStorage, "DATABASE_BYTES");
    assert.equal(asset.width, 1000);
    assert.equal(asset.height, 760);
    assert.ok(asset.altText.length >= 30);
  }
});

test("V11.37.3 migration stores the shop photographs in the database and maps all 30 connected products without remote runtime links", () => {
  assert.equal((migration.match(/INSERT INTO "StoredMediaAsset"/g) ?? []).length, 33);
  assert.match(migration, /V11\.37\.3 requires all 30 connected shop products/);
  assert.match(migration, /V11\.37\.3 database photography update incomplete/);
  assert.doesNotMatch(migration, /https?:\/\//);
  assert.doesNotMatch(migration, /\/api\/media\/product-(?:0[1-9]|10)(?:\?|')/);
  assert.doesNotMatch(migration, /\bDROP\s+(TABLE|TYPE|COLUMN)\b/i);
  assert.doesNotMatch(migration, /\bTRUNCATE\b/i);
  assert.doesNotMatch(migration, /\bDELETE\s+FROM\b/i);

  for (let index = 0; index < uatSlugs.length; index += 1) {
    const slug = uatSlugs[index];
    const key = `shop-product-${String(index + 1).padStart(2, "0")}`;
    assert.match(migration, new RegExp(`'${slug}'`));
    assert.match(migration, new RegExp(`/api/media/${key}\\?v=11373`));
  }

  for (const slug of starterSlugs) {
    assert.match(migration, new RegExp(`'${slug}'`));
  }
});

test("V11.37.3 product cards eagerly request real catalog photography so long-page visual UAT does not leave off-screen media blank", () => {
  assert.match(productCard, /decoding="async"\s+loading="eager"/);
  assert.doesNotMatch(productCard, /loading="lazy"/);
  assert.match(productCard, /src=\{image\.url\}/);
  assert.match(productCard, /localizedOptionalText/);
});
