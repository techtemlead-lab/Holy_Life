import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const doctorForm = fs.readFileSync("src/components/appointments/doctor-form.tsx", "utf8");
const schedulePage = fs.readFileSync("src/app/admin/healthcare/schedules/page.tsx", "utf8");
const css = fs.readFileSync("src/app/globals.css", "utf8");

test("doctor photo control is moved below the primary profile grids", () => {
  const identityStart = doctorForm.indexOf('className="admin-form-grid admin-form-grid-three"');
  const identityEnd = doctorForm.indexOf('</div>\n      </div>', identityStart);
  const photo = doctorForm.indexOf('className="doctor-profile-photo-row"');
  const bios = doctorForm.indexOf('Professional bio (English)');
  const featured = doctorForm.indexOf('name="isFeatured"');

  assert.ok(identityStart >= 0 && identityEnd > identityStart);
  assert.ok(photo > identityEnd, "photo must not stay inside the identity grid");
  assert.ok(photo > bios, "photo should sit below the bio fields");
  assert.ok(photo < featured, "photo should stay immediately before the Featured control");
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
