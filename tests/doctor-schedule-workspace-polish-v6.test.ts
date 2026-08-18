import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const page = readFileSync("src/app/admin/healthcare/schedules/page.tsx", "utf8");
const scheduleRoute = readFileSync("src/app/api/admin/healthcare/schedules/route.ts", "utf8");
const overrideRoute = readFileSync("src/app/api/admin/healthcare/availability/route.ts", "utf8");
const css = readFileSync("src/app/globals.css", "utf8");

test("availability rules card is removed while public availability action remains", () => {
  assert.doesNotMatch(page, /title="Availability rules"/);
  assert.match(page, /Open public availability/);
});

test("weekly schedule and date override use a balanced dedicated grid", () => {
  assert.match(page, /schedule-management-grid/);
  assert.match(css, /\.schedule-management-grid\s*\{[\s\S]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/);
});

test("saved weekly and override records expose edit and remove actions", () => {
  assert.match(page, /editScheduleId=/);
  assert.match(page, /editOverrideId=/);
  assert.match(page, />\s*Edit\s*</);
  assert.match(page, />Remove<\/button>/);
});

test("weekly schedule edit updates by id instead of creating a duplicate", () => {
  assert.match(scheduleRoute, /const scheduleId = formText\(form, "scheduleId"/);
  assert.match(scheduleRoute, /db\.doctorSchedule\.update/);
  assert.match(scheduleRoute, /Another weekly window already uses that weekday and time range/);
});

test("date override edit updates by id and preserves availability capacity data", () => {
  assert.match(overrideRoute, /const overrideId = formText\(form, "overrideId"/);
  assert.match(overrideRoute, /db\.doctorAvailabilityOverride\.update/);
  assert.match(page, /Capacity \{override\.maxPatients \?\? 1\}/);
  assert.match(page, /\{override\.slotMinutes \?\? 30\} min slots/);
});

test("record cards use compact metadata chips and no whitespace-heavy rules panel", () => {
  assert.match(css, /\.schedule-record-chips/);
  assert.match(css, /\.schedule-record-card/);
  assert.doesNotMatch(page, /Double booking/);
  assert.doesNotMatch(page, /Booking window/);
  assert.doesNotMatch(page, /Timezone/);
});
