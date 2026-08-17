import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");

test("archived medical departments expose an explicit restore action", () => {
  const page = read("src/app/admin/healthcare/departments/page.tsx");
  const restore = read("src/app/api/admin/healthcare/departments/[departmentId]/restore/route.ts");

  assert.match(page, /departments\/\$\{department\.id\}\/restore/);
  assert.match(page, />\s*Restore\s*</);
  assert.match(restore, /data: \{ isActive: true \}/);
  assert.match(restore, /action: "STATUS_CHANGE"/);
  assert.match(restore, /from: "ARCHIVED"/);
  assert.match(restore, /to: "ACTIVE"/);
  assert.match(restore, /healthcare\.doctors\.department\.archive/);
});

test("editing an archived department no longer silently restores it", () => {
  const update = read("src/app/api/admin/healthcare/departments/[departmentId]/route.ts");
  assert.doesNotMatch(update, /isActive:\s*true/);
});

test("medical department directory becomes labeled cards on tablet and narrow screens", () => {
  const page = read("src/app/admin/healthcare/departments/page.tsx");
  const css = read("src/app/globals.css");

  for (const label of ["Department", "Code", "Order", "Doctors", "Appointments", "Status", "Action"]) {
    assert.ok(page.includes(`data-label="${label}"`), `missing mobile label ${label}`);
  }

  assert.match(css, /Fresh UAT: archived departments restore explicitly; tablet and narrow screens use readable cards/);
  assert.match(css, /@media \(max-width: 1024px\) \{[\s\S]*\.medical-department-table thead \{[\s\S]*display: none;/);
  assert.match(css, /\.medical-department-table td::before \{[\s\S]*content: attr\(data-label\);/);
  assert.match(css, /\.medical-department-table-wrap \{[\s\S]*overflow: visible;/);
});
