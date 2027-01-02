import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("V11.35.3 gives the Doctor editor an information-first overview without changing operational links", () => {
  const page = read("src/app/admin/healthcare/doctors/[doctorId]/page.tsx");

  assert.match(page, /doctor-profile-overview/);
  assert.match(page, /Public Our Expertise profile/);
  assert.match(page, /href={`\/our-expertise\/\$\{doctor\.slug\}`}/);
  assert.match(page, /href={`\/admin\/healthcare\/schedules\?doctorId=\$\{doctor\.id\}`}/);
  assert.match(page, /doctor-profile-side-stack/);
  assert.match(page, /Recent appointments/);
  assert.match(page, /Archive doctor/);
});

test("V11.35.3 preserves every Doctor profile mutation field while reorganizing the form", () => {
  const form =
    read("src/components/appointments/doctor-form.tsx") +
    "\n" +
    read("src/components/appointments/doctor-biography-media-section.tsx");
  const requiredNames = [
    "code",
    "experienceYears",
    "displayOrder",
    "name",
    "nameBn",
    "slug",
    "departmentId",
    "designation",
    "designationBn",
    "specialization",
    "specializationBn",
    "qualifications",
    "qualificationsBn",
    "status",
    "isFeatured",
    "email",
    "phone",
    "consultationFee",
    "followUpFee",
    "roomLabel",
    "roomLabelBn",
    "location",
    "locationBn",
    "bio",
    "bioBn",
  ];

  for (const name of requiredNames) {
    assert.match(form, new RegExp(`name="${name}"`), `Doctor form must preserve ${name}.`);
  }

  assert.match(form, /doctor-form-section-number">01/);
  assert.match(form, /doctor-form-section-number">02/);
  assert.match(form, /doctor-form-section-number">03/);
  assert.match(form, /Show this doctor earlier on Our Expertise and appointment listings/);
  assert.match(form, /doctor-form-save-bar/);
});

test("V11.35.3 keeps the Doctor editor responsive and scopes the new visual system", () => {
  const styles = read("src/app/globals.css");

  assert.match(styles, /\.doctor-profile-overview\s*\{/);
  assert.match(styles, /\.doctor-profile-workspace\s*\{[\s\S]*?grid-template-columns:/);
  assert.match(styles, /\.doctor-form-grid\s*\{[\s\S]*?repeat\(6, minmax\(0, 1fr\)\)/);
  assert.match(styles, /\.doctor-profile-side-stack\s*\{[\s\S]*?position:\s*sticky/);
  assert.match(styles, /@media \(max-width: 1024px\)[\s\S]*?\.doctor-profile-side-stack\s*\{[\s\S]*?position:\s*static/);
  assert.match(styles, /@media \(max-width: 560px\)[\s\S]*?\.doctor-form-grid\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0, 1fr\)/);
});
