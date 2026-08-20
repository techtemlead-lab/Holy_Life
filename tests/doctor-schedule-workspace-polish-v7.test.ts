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

test("record-heavy desktop schedules are bounded without forcing empty fixed-height panels", () => {
  assert.match(css, /Holy Life UAT V7/);
  assert.match(css, /max-height: clamp\(220px, 25vh, 280px\)/);
  assert.match(css, /overflow-y: auto/);
  assert.match(css, /scrollbar-gutter: stable/);
  assert.doesNotMatch(css, /height: clamp\(248px, 31vh, 330px\)/);
});

test("weekly and override forms use the available desktop width and collapse safely", () => {
  assert.match(page, /schedule-weekly-fields/);
  assert.match(page, /schedule-override-primary-grid/);
  assert.match(page, /schedule-override-details-grid/);
  assert.match(css, /\.schedule-weekly-fields[\s\S]*repeat\(4, minmax\(0, 1fr\)\)/);
  assert.match(css, /\.schedule-override-details-grid[\s\S]*repeat\(4, minmax\(0, 1fr\)\)/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*grid-template-columns: minmax\(0, 1fr\)/);
});

test("tablet layouts release the desktop record-list cap", () => {
  assert.match(css, /@media \(max-width: 1100px\)/);
  assert.match(css, /max-height: none/);
  assert.match(css, /overflow: visible/);
});
