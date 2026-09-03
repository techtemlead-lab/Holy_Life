import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const schema = readFileSync("prisma/schema.prisma", "utf8");
const migration = readFileSync(
  "prisma/migrations/20260903213000_v11_37_production_like_uat_dataset/migration.sql",
  "utf8",
);
const mediaRoute = readFileSync("src/app/api/media/[key]/route.ts", "utf8");
const renderer = readFileSync("src/components/cms/public-page-renderer.tsx", "utf8");
const defaults = readFileSync("src/lib/cms/defaults.ts", "utf8");

test("V11.37 stores visual assets as database bytes and serves them from same-origin media routes", () => {
  assert.match(schema, /model StoredMediaAsset \{/);
  assert.match(schema, /data\s+Bytes\s+@db\.ByteA/);
  assert.match(schema, /key\s+String\s+@unique/);
  assert.match(mediaRoute, /db\.storedMediaAsset\.findUnique/);
  assert.match(mediaRoute, /Uint8Array\.from\(asset\.data\)/);
  assert.match(mediaRoute, /PUBLIC_RASTER_MIME_TYPES/);
  assert.match(mediaRoute, /max-age=31536000, immutable/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS "StoredMediaAsset"/);
  assert.match(migration, /decode\('[A-Za-z0-9+/=]+'\s*,\s*'base64'\)/);
  assert.doesNotMatch(migration, /https?:\/\//);
});

test("V11.37 connects database-backed images across public CMS, doctors, commerce, learning and blog", () => {
  assert.match(renderer, /pictureUrl=\{readString\(content, "imageUrl"\) \|\| undefined\}/);
  assert.match(defaults, /imageUrl: "\/api\/media\/hero-health"/);
  assert.match(defaults, /imageUrl: "\/api\/media\/hero-doctors"/);
  assert.match(defaults, /imageUrl: "\/api\/media\/hero-learning"/);
  assert.match(defaults, /imageUrl: "\/api\/media\/hero-commerce"/);
  assert.match(migration, /INSERT INTO "DoctorProfileImage"/);
  assert.match(migration, /INSERT INTO "ProductImage"/);
  assert.match(migration, /INSERT INTO "WebsiteMedia"/);
  assert.match(migration, /INSERT INTO "InstructorProfile"/);
  assert.match(migration, /INSERT INTO "BlogPost"/);
});

test("V11.37 provides dense connected production-style records without destructive SQL or external delivery side effects", () => {
  for (const table of [
    "PatientProfile",
    "Appointment",
    "ClinicalEncounter",
    "Prescription",
    "WellnessProgram",
    "WellnessEnrollment",
    "CommerceOrder",
    "PaymentAccount",
    "Course",
    "CourseEnrollment",
    "BlogPost",
    "SupportTicket",
  ]) {
    assert.match(migration, new RegExp(`INSERT INTO "${table}"`));
  }

  assert.match(migration, /'members',32/);
  assert.match(migration, /'doctors',8/);
  assert.match(migration, /'appointments',96/);
  assert.match(migration, /'products',30/);
  assert.match(migration, /'orders',60/);
  assert.match(migration, /'courses',10/);
  assert.match(migration, /'blogPosts',24/);
  assert.match(migration, /'wellnessPrograms',8/);
  assert.match(migration, /'mediaAssets',38/);

  assert.doesNotMatch(migration, /\bDROP\s+(TABLE|TYPE|COLUMN)\b/i);
  assert.doesNotMatch(migration, /\bTRUNCATE\b/i);
  assert.doesNotMatch(migration, /\bDELETE\s+FROM\b/i);
  assert.doesNotMatch(migration, /INSERT INTO "MessagingDelivery"/);
  assert.match(migration, /'CANCELED'/);
});
