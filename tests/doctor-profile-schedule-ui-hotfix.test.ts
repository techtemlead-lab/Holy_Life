import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const schedulePage = readFileSync("src/app/admin/healthcare/schedules/page.tsx", "utf8");
const selector = readFileSync("src/components/appointments/doctor-schedule-selector.tsx", "utf8");
const css = readFileSync("src/app/globals.css", "utf8");

test("schedule doctor selection auto-opens without redundant submit button", () => {
  assert.match(schedulePage, /DoctorScheduleSelector/);
  assert.match(schedulePage, /key=\{selectedDoctorId \|\| "none"\}/);
  assert.doesNotMatch(schedulePage, />Open schedule</);
  assert.match(selector, /router\.replace\(`/);
  assert.match(selector, /onChange=\{\(event\) => changeDoctor/);
  assert.match(selector, /defaultValue=\{selectedDoctorId\}/);
  assert.doesNotMatch(selector, /useEffect|useState|setValue/);
});

test("doctor form fields do not stretch to the photo row height", () => {
  assert.match(css, /\.panel-app \.admin-form-grid > \.form-field/);
  assert.match(css, /align-self:\s*start/);
  assert.match(css, /align-content:\s*start/);
  assert.match(css, /\.panel-app \.doctor-image-field/);
});

test("doctor summary rows use compact structured values", () => {
  assert.match(css, /\.panel-app \.doctor-admin-summary > div span/);
  assert.match(css, /grid-template-columns:\s*minmax\(0, 1fr\) auto/);
  assert.match(css, /background:\s*var\(--surface-soft\)/);
});

test("schedule selector has compact desktop and mobile layouts", () => {
  assert.match(css, /\.schedule-selector-card/);
  assert.match(css, /\.schedule-doctor-select-control/);
  assert.match(css, /@media \(max-width: 760px\)/);
});
