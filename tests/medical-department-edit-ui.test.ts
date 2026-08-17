import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");

test("medical department editing uses a responsive dialog instead of expanding inside the table", () => {
  const page = read("src/app/admin/healthcare/departments/page.tsx");
  const editor = read("src/components/healthcare/department-edit-dialog.tsx");

  assert.match(page, /DepartmentEditDialog/);
  assert.doesNotMatch(page, /table-action-details/);
  assert.doesNotMatch(page, /table-action-form/);
  assert.match(editor, /<dialog/);
  assert.match(editor, /showModal\(\)/);
  assert.match(editor, /Save changes/);
  assert.match(editor, /Cancel/);
});

test("department edit keeps the existing dynamic update endpoint and complete bilingual fields", () => {
  const editor = read("src/components/healthcare/department-edit-dialog.tsx");

  assert.match(editor, /\/api\/admin\/healthcare\/departments\/\$\{department\.id\}/);
  for (const field of [
    'name="name"',
    'name="nameBn"',
    'name="code"',
    'name="slug"',
    'name="description"',
    'name="descriptionBn"',
    'name="displayOrder"',
  ]) {
    assert.ok(editor.includes(field), `missing ${field}`);
  }
});

test("medical department layout avoids the cramped side-by-side table at ordinary desktop widths", () => {
  const page = read("src/app/admin/healthcare/departments/page.tsx");
  const css = read("src/app/globals.css");

  assert.match(page, /medical-department-layout/);
  assert.match(page, /medical-department-table/);
  assert.match(css, /@media \(max-width: 1420px\)[\s\S]*\.medical-department-layout \{[\s\S]*grid-template-columns: minmax\(0, 1fr\);/);
  assert.match(css, /\.department-edit-dialog::backdrop/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*\.department-edit-form-grid \{[\s\S]*grid-template-columns: minmax\(0, 1fr\);/);
});
