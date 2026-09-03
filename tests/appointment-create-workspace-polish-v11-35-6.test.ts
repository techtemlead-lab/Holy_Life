import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const page = readFileSync("src/app/admin/healthcare/appointments/create/page.tsx", "utf8");
const css = readFileSync("src/app/globals.css", "utf8");

test("V11.35.6 removes the dead-space appointment composition and keeps one focused booking form", () => {
  assert.match(page, /className="appointment-create-page"/);
  assert.match(page, /className="appointment-create-workspace"/);
  assert.match(page, /title="Appointment information"/);
  assert.match(page, /title="Time and confirmation"/);
  assert.doesNotMatch(page, /<div className="content-grid content-grid-main">/);
});

test("V11.35.6 preserves appointment mutation fields, slot capacity, and confirmed-booking behavior", () => {
  for (const field of [
    'name="doctorId"',
    'name="date"',
    'name="patientName"',
    'name="patientPhone"',
    'name="patientEmail"',
    'name="serviceType"',
    'name="reason"',
    'name="notes"',
  ]) {
    assert.match(page, new RegExp(field));
  }
  assert.match(page, /<SlotPicker slots=\{availability\.slots\} \/>/);
  assert.match(page, /action="\/api\/admin\/healthcare\/appointments"/);
  assert.match(page, /Create confirmed appointment/);
  assert.match(page, /disabled=\{!availability\.slots\.some\(\(slot\) => slot\.available > 0\)\}/);
});

test("V11.35.6 keeps doctor/date availability checking separate from patient submission", () => {
  assert.match(page, /<form className="appointment-create-selector" method="get">/);
  assert.match(page, /Check slots/);
  assert.match(page, /className="appointment-create-booking-form"/);
  assert.match(page, /method="post"/);
});

test("V11.35.6 uses a scoped responsive layout instead of global card overrides", () => {
  assert.match(css, /\/\* V11\.35\.6 — appointment create workspace polish \*\//);
  assert.match(css, /\.appointment-create-workspace\s*\{/);
  assert.match(css, /grid-template-columns: minmax\(0, 1\.32fr\) minmax\(360px, \.78fr\)/);
  assert.match(css, /\.appointment-create-side-stack\s*\{[\s\S]*position: sticky/);
  assert.match(css, /@media \(max-width: 560px\)[\s\S]*\.appointment-create-side-stack \.slot-grid/);
  assert.doesNotMatch(css.slice(css.indexOf("/* V11.35.6")), /(?:^|\n)\s*\.section-card\s*\{/);
});
