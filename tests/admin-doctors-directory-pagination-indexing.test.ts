import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("public doctor listing orders strictly by admin-defined displayOrder first", () => {
  const queries = read("src/lib/appointments/queries.ts");
  assert.match(
    queries,
    /orderBy:\s*\[\{\s*displayOrder:\s*"asc"\s*\},\s*\{\s*isFeatured:\s*"desc"\s*\},\s*\{\s*name:\s*"asc"\s*\}\]/,
  );
});

test("doctor API route exposes audited PATCH (index/status) and safe DELETE endpoints", () => {
  const route = read("src/app/api/admin/healthcare/doctors/[doctorId]/route.ts");

  assert.match(route, /export async function PATCH\(/);
  assert.match(route, /export async function DELETE\(/);
  assert.match(route, /Display order must be a whole number between 0 and 10000/);
  assert.match(route, /action:\s*statusChanged\s*\?\s*"STATUS_CHANGE"\s*:\s*"UPDATE"/);
  assert.match(route, /action:\s*"DELETE"/);
  assert.match(route, /canDisableInstead:\s*true/);
  assert.match(route, /status:\s*409/);
  assert.match(route, /doctorAccessWhere\(session\.user,\s*"healthcare\.doctors\.doctor\.edit"\)/);
  assert.match(route, /doctorAccessWhere\(session\.user,\s*"healthcare\.doctors\.doctor\.archive"\)/);
  assert.match(route, /invalidateHealthcareDoctorsCache\(/);
});

test("admin doctors directory page uses single-line filters, indexing, inline actions, and server pagination", () => {
  const page = read("src/app/admin/healthcare/doctors/page.tsx");
  assert.match(page, /computePaginationMeta/);
  assert.match(page, /parsePageNumber/);
  assert.match(page, /buildPageWindow/);
  assert.match(page, /DoctorDirectoryFilters/);
  assert.match(page, /DoctorIndexControl/);
  assert.match(page, /DoctorRowActions/);
  assert.match(page, /doctor-admin-mobile-directory/);
  assert.match(page, /skip:\s*pagination\.skip/);
  assert.match(page, /take:\s*pagination\.pageSize/);
  assert.match(page, /Doctors pagination/);
  assert.match(page, /href="\/admin\/healthcare\/doctors\/create"/);
  assert.doesNotMatch(page, /ManagementModeTabs/);
  assert.doesNotMatch(page, />Apply filters</);
  assert.doesNotMatch(page, />Reset</);
});

test("DoctorDirectoryFilters renders single-line Doctor directory heading with search, filters, sort, and page size", () => {
  const filters = read("src/components/appointments/doctor-directory-filters.tsx");
  assert.match(filters, /Doctor directory/);
  assert.match(filters, /xl:flex-row/);
  assert.match(filters, /xl:flex-nowrap/);
  assert.match(filters, /params\.delete\("page"\)/);
  assert.match(filters, /router\.replace/);
  assert.match(filters, /320/);
  assert.match(filters, /All statuses/);
  assert.match(filters, /All departments/);
  assert.match(filters, /Has schedule/);
  assert.match(filters, /No schedule/);
  assert.match(filters, /Index \(0→9\)/);
  assert.match(filters, /10 \/ page/);
  assert.match(filters, /Clear filters/);
});

test("DoctorDirectoryActions supports inline display index editing, enable/disable toggle, and delete confirmation modal", () => {
  const actions = read("src/components/appointments/doctor-directory-actions.tsx");
  assert.match(actions, /export function DoctorIndexControl\(/);
  assert.match(actions, /export function DoctorRowActions\(/);
  assert.match(actions, /method:\s*"PATCH"/);
  assert.match(actions, /method:\s*"DELETE"/);
  assert.match(actions, /Dialog/);
  assert.match(actions, /Disable doctor/);
  assert.match(actions, /Archive doctor/);
  assert.match(actions, /Delete permanently/);
});

test("Add Doctor page uses brand-new DoctorCreateStudio with live preview and photo source switch", () => {
  const createPage = read("src/app/admin/healthcare/doctors/create/page.tsx");
  assert.match(createPage, /DoctorCreateStudio/);
  assert.match(createPage, /suggestedDisplayOrder/);
  assert.doesNotMatch(createPage, /<DoctorForm/);

  const studio = read("src/components/appointments/doctor-create-studio.tsx");
  for (const name of [
    "name",
    "code",
    "departmentId",
    "specialization",
    "designation",
    "qualifications",
    "experienceYears",
    "displayOrder",
    "slug",
    "isFeatured",
    "nameBn",
    "designationBn",
    "specializationBn",
    "qualificationsBn",
    "email",
    "phone",
    "consultationFee",
    "followUpFee",
    "roomLabel",
    "roomLabelBn",
    "location",
    "locationBn",
    "profileImage",
    "profileImageUrl",
    "bio",
    "bioBn",
  ]) {
    assert.ok(studio.includes(`name="${name}"`), `DoctorCreateStudio must include name="${name}"`);
  }
  assert.match(studio, /Live card preview/);
  assert.match(studio, /<DoctorAccountFields/);
  assert.match(studio, /switchPhotoSource/);
});

test("Doctor profile meta helper sanitizes safely and DoctorBiographyMediaSection matches mockup UI", async () => {
  const { parseDoctorProfileMetaJson, sanitizeDoctorProfileMeta } = await import(
    "../src/lib/appointments/doctor-profile-meta"
  );

  assert.equal(parseDoctorProfileMetaJson(""), null);
  assert.equal(parseDoctorProfileMetaJson("not-json"), null);

  const sanitized = sanitizeDoctorProfileMeta({
    languages: ["English", "english", " বাংলা ", ""],
    areasOfExpertise: ["Preventive Cardiology", "Hypertension"],
    tagline: "  Compassionate clinical care  ",
    workExperience: [
      {
        id: "e1",
        role: "Consultant Cardiologist",
        institution: "Holy Life Medical Centre",
        startYear: "2021",
        endYear: "2025",
        isCurrent: true,
      },
      { role: "", institution: "Ignored" },
    ],
  });
  assert.deepEqual(sanitized.languages, ["English", "বাংলা"]);
  assert.deepEqual(sanitized.areasOfExpertise, ["Preventive Cardiology", "Hypertension"]);
  assert.equal(sanitized.tagline, "Compassionate clinical care");
  assert.equal(sanitized.workExperience.length, 1);
  assert.equal(sanitized.workExperience[0]?.endYear, "Present");

  const section = read("src/components/appointments/doctor-biography-media-section.tsx");
  assert.match(section, /Languages Spoken/);
  assert.match(section, /Areas of Expertise/);
  assert.match(section, /Short Tagline \/ Quote/);
  assert.match(section, /Work Experience &amp; Timeline/);
  assert.match(section, /name="profileMetaJson"/);
  assert.match(section, /Auto-synced with public doctor profile page/);
  assert.match(section, /Save Changes/);

  const route = read("src/app/api/admin/healthcare/doctors/[doctorId]/route.ts");
  assert.match(route, /doctorProfileMetaKey/);
  assert.match(route, /tx\.systemSetting\.upsert/);

  const publicProfile = read("src/app/our-expertise/[slug]/page.tsx");
  assert.match(publicProfile, /getDoctorProfileMeta/);
  assert.match(publicProfile, /Work experience & timeline/);
  assert.match(publicProfile, /profileMeta\.areasOfExpertise/);
});
