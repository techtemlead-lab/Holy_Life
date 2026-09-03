import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const page = readFileSync("src/app/admin/healthcare/schedules/page.tsx", "utf8");
const css = readFileSync("src/app/globals.css", "utf8");

test("schedule workspace keeps public availability beside a compact summary toolbar", () => {
  assert.match(page, /className="schedule-management-toolbar"/);
  assert.match(page, /selectedDoctor\.schedules\.length/);
  assert.match(page, /selectedDoctor\.availability\.length/);
  assert.match(page, /schedule-public-availability-button/);
  assert.doesNotMatch(page, /className="schedule-public-availability-action"/);
});

test("record-heavy schedules use normal page flow instead of a nested scrollbar", () => {
  assert.match(css, /Holy Life V11\.35\.5/);
  assert.match(css, /\.schedule-management-grid \.schedule-window-list,[\s\S]*max-height:\s*none/);
  assert.match(css, /\.schedule-management-grid \.schedule-window-list,[\s\S]*overflow:\s*visible/);
  assert.match(css, /scrollbar-gutter:\s*auto/);
  assert.match(css, /\.schedule-window-grid[\s\S]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/);
});

test("weekly and override forms use the available desktop width and collapse safely", () => {
  assert.match(page, /schedule-weekly-fields/);
  assert.match(page, /ScheduleOverrideFields/);
  assert.match(css, /\.schedule-weekly-fields[\s\S]*repeat\(4, minmax\(0, 1fr\)\)/);
  assert.match(css, /\.schedule-override-details-grid-available[\s\S]*repeat\(4, minmax\(0, 1fr\)\)/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*grid-template-columns: minmax\(0, 1fr\)/);
});

test("tablet layouts keep schedule records in document flow", () => {
  assert.match(css, /@media \(max-width: 1100px\)/);
  assert.match(css, /\.schedule-management-grid[\s\S]*grid-template-columns:\s*minmax\(0, 1fr\)/);
  assert.match(css, /\.schedule-management-grid \.schedule-window-grid[\s\S]*repeat\(2, minmax\(0, 1fr\)\)/);
});
