import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const doctorForm = fs.readFileSync("src/components/appointments/doctor-form.tsx", "utf8");
const schedulePage = fs.readFileSync("src/app/admin/healthcare/schedules/page.tsx", "utf8");
const css = fs.readFileSync("src/app/globals.css", "utf8");

test("doctor photo control remains below the primary identity and contact grids", () => {
  const identitySection = doctorForm.indexOf('doctor-form-section-number">01');
  const contactSection = doctorForm.indexOf('doctor-form-section-number">02');
  const biographySection = doctorForm.indexOf('doctor-form-section-number">03');
  const bios = doctorForm.indexOf('Professional bio (English)');
  const photo = doctorForm.indexOf('className="doctor-profile-photo-row doctor-form-span-6"');

  assert.ok(identitySection >= 0, "identity section must remain present");
  assert.ok(contactSection > identitySection, "contact section must follow identity");
  assert.ok(biographySection > contactSection, "biography section must follow contact");
  assert.ok(bios > biographySection, "biography fields must remain inside the media section");
  assert.ok(photo > bios, "photo should sit below the biography fields");
});

test("doctor photo row is bounded and mobile-safe", () => {
  assert.match(css, /\.doctor-profile-photo-row\s*\{[\s\S]*grid-template-columns:\s*minmax\(0, 560px\)/);
  assert.match(css, /@media \(max-width:\s*760px\)[\s\S]*\.doctor-profile-photo-row\s*\{[\s\S]*grid-template-columns:\s*minmax\(0, 1fr\)/);
});

test("doctor profile summary cannot force horizontal overflow on narrow screens", () => {
  assert.match(css, /@media \(max-width:\s*1024px\)[\s\S]*\.panel-app \.doctor-admin-summary[\s\S]*max-width:\s*100%/);
  assert.match(css, /@media \(max-width:\s*760px\)[\s\S]*\.panel-app \.doctor-admin-summary > div span[\s\S]*grid-template-columns:\s*minmax\(0, 1fr\)/);
});

test("selected doctor schedule banner keeps status beside the doctor name", () => {
  assert.match(schedulePage, /className="schedule-doctor-meta"/);
  assert.match(schedulePage, /className="schedule-doctor-title-row"[\s\S]*<strong>\{selectedDoctor\.name\}<\/strong>[\s\S]*<StatusBadge/);
  assert.match(css, /\.panel-app \.schedule-doctor-heading\s*\{[\s\S]*grid-template-columns:\s*auto minmax\(0, 1fr\)/);
  assert.match(css, /\.schedule-doctor-title-row[\s\S]*justify-content:\s*flex-start/);
});
