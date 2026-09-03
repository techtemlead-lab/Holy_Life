import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const page = readFileSync("src/app/admin/healthcare/schedules/page.tsx", "utf8");
const overrideFields = readFileSync("src/components/appointments/schedule-override-fields.tsx", "utf8");
const css = readFileSync("src/app/globals.css", "utf8");

test("V11.35.5 removes nested schedule scrolling and presents weekly windows as compact cards", () => {
  assert.match(page, /schedule-window-list schedule-window-grid/);
  assert.match(css, /Holy Life V11\.35\.5/);
  assert.match(css, /\.schedule-management-grid \.schedule-window-list,[\s\S]*max-height:\s*none/);
  assert.match(css, /\.schedule-management-grid \.schedule-window-grid[\s\S]*repeat\(2, minmax\(0, 1fr\)\)/);
});

test("V11.35.5 keeps one selected-doctor identity in the management toolbar", () => {
  const doctorHeadingCount = (page.match(/className="schedule-doctor-heading"/g) ?? []).length;
  assert.equal(doctorHeadingCount, 1);
  assert.match(page, /schedule-management-toolbar-actions/);
  assert.match(page, /Open public availability/);
});

test("V11.35.5 exposes explicit weekly and date-override editor states", () => {
  assert.match(page, /Weekly window editor/);
  assert.match(page, /Editing \$\{weekdayLabels\[editingSchedule\.weekday\]/);
  assert.match(page, /Date override editor/);
  assert.match(page, /Only fields relevant to the selected override type are shown/);
});

test("V11.35.5 only renders override controls that apply to the selected override type", () => {
  assert.match(overrideFields, /const showsTimeRange = kind === "BLOCKED" \|\| kind === "AVAILABLE"/);
  assert.match(overrideFields, /const showsCapacity = kind === "AVAILABLE"/);
  assert.match(overrideFields, /required=\{kind === "AVAILABLE"\}/);
  assert.match(overrideFields, /Full-day leave needs only the date and an optional note/);
  assert.match(overrideFields, /name="slotMinutes"/);
  assert.match(overrideFields, /name="maxPatients"/);
});

test("V11.35.5 preserves schedule mutation names and operational destinations", () => {
  for (const field of ["doctorId", "scheduleId", "weekday", "startTime", "endTime", "slotMinutes", "maxPatients", "breakStart", "breakEnd", "isActive", "overrideId", "date", "kind", "reason"]) {
    assert.match(page + overrideFields, new RegExp(`name="${field}"`));
  }
  assert.match(page, /action="\/api\/admin\/healthcare\/schedules"/);
  assert.match(page, /action="\/api\/admin\/healthcare\/availability"/);
  assert.match(page, /editScheduleId=/);
  assert.match(page, /editOverrideId=/);
});
