import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const manifest = JSON.parse(
  readFileSync("scripts/uat-dataset/media-sources-v11-37-2.json", "utf8"),
) as {
  identityPolicy: string;
  assets: Array<{
    key: string;
    category: string;
    source: string;
    sourcePage: string;
    downloadUrl: string;
    license: string;
    licenseUrl: string;
    runtimeStorage: string;
    identityUse: boolean;
    width: number;
    height: number;
    altText: string;
  }>;
};

const migration = readFileSync(
  "prisma/migrations/20260904042000_v11_37_2_real_photography_media/migration.sql",
  "utf8",
);

const expectedKeys = [
  ...Array.from({ length: 8 }, (_, index) => `blog-${String(index + 1).padStart(2, "0")}`),
  ...Array.from({ length: 6 }, (_, index) => `course-${String(index + 1).padStart(2, "0")}`),
  ...Array.from({ length: 8 }, (_, index) => `doctor-${String(index + 1).padStart(2, "0")}`),
  "hero-about",
  "hero-appointment",
  "hero-commerce",
  "hero-doctors",
  "hero-health",
  "hero-learning",
  ...Array.from({ length: 10 }, (_, index) => `product-${String(index + 1).padStart(2, "0")}`),
].sort();

test("V11.37.2 uses a complete licensed real-photography manifest and keeps runtime storage database-backed", () => {
  assert.equal(manifest.assets.length, 38);
  assert.deepEqual(
    manifest.assets.map((asset) => asset.key).sort(),
    expectedKeys,
  );

  for (const asset of manifest.assets) {
    assert.equal(asset.source, "Pexels");
    assert.match(asset.sourcePage, /^https:\/\/www\.pexels\.com\/photo\/\d+\/$/);
    assert.match(asset.downloadUrl, /^https:\/\/images\.pexels\.com\/photos\/\d+\/pexels-photo-\d+\.jpeg\?/);
    assert.equal(asset.license, "Pexels License");
    assert.equal(asset.licenseUrl, "https://www.pexels.com/license/");
    assert.equal(asset.runtimeStorage, "DATABASE_BYTES");
    assert.ok(asset.width >= 800);
    assert.ok(asset.height >= 700);
    assert.ok(asset.altText.length >= 24);
  }
});

test("V11.37.2 does not impersonate fictional doctors with identifiable stock portraits", () => {
  const doctorAssets = manifest.assets.filter((asset) => asset.category === "doctor");
  assert.equal(doctorAssets.length, 8);
  assert.ok(manifest.identityPolicy.includes("never paired with identifiable stock portraits"));
  for (const asset of doctorAssets) {
    assert.equal(asset.identityUse, false);
  }
});

test("V11.37.2 migration replaces all 38 media blobs with JPEG photography and keeps remote URLs out of runtime DB media", () => {
  const updates = migration.match(/UPDATE "StoredMediaAsset"/g) ?? [];
  assert.equal(updates.length, 38);
  assert.match(migration, /"mimeType"='image\/jpeg'/);
  assert.match(migration, /cover photograph/);
  assert.match(migration, /UPDATE "DoctorProfileImage" AS dpi/);
  assert.match(migration, /UPDATE "ProductImage"/);
  assert.doesNotMatch(migration, /https?:\/\//);
  assert.doesNotMatch(migration, /\bDROP\s+(TABLE|TYPE|COLUMN)\b/i);
  assert.doesNotMatch(migration, /\bTRUNCATE\b/i);
  assert.doesNotMatch(migration, /\bDELETE\s+FROM\b/i);

  for (const key of expectedKeys) {
    assert.match(migration, new RegExp(`"key"='${key}'`));
  }
});
