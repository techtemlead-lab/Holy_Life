import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");

test("Users & Access filters update automatically without an Apply button", () => {
  const page = read("src/app/super-admin/administration/users/page.tsx");
  const filters = read("src/components/super-admin/user-control-filters.tsx");
  assert.match(page, /UserControlFilters/);
  assert.doesNotMatch(page, /Apply filters/);
  assert.match(filters, /router\.replace/);
  assert.match(filters, /setTimeout\(\(\) => navigate\(query, status, type\), 350\)/);
  assert.match(filters, /onChange=.*setStatus/s);
  assert.match(filters, /Clear filters/);
});


test("Users & Access search keeps its client component mounted while URL filters refresh", () => {
  const page = read("src/app/super-admin/administration/users/page.tsx");
  const filters = read("src/components/super-admin/user-control-filters.tsx");
  assert.doesNotMatch(page, /key=\{`\$\{q\}\|\$\{status\}\|\$\{type\}`\}/);
  assert.doesNotMatch(page, /Search updates automatically/);
  assert.doesNotMatch(filters, /Filters update automatically/);
  assert.match(filters, /has-active-filters/);
  assert.match(filters, /Clear filters/);
  assert.match(filters, /className="sr-only" aria-live="polite"/);
});

test("global panel workspace search is functional and keyboard accessible", () => {
  const shell = read("src/components/layout/panel-shell.tsx");
  const search = read("src/components/layout/workspace-search.tsx");
  assert.match(shell, /WorkspaceSearch locale=\{locale\} navigation=\{navigation\}/);
  assert.match(search, /flattenNavigation/);
  assert.match(search, /event\.key\.toLowerCase\(\) === "k"/);
  assert.match(search, /id="workspace-search-results"/);
  assert.match(search, /role="listbox"/);
  assert.match(search, /No matching page or section/);
});

test("user detail page uses aligned semantic identity rows and role cards", () => {
  const page = read("src/app/super-admin/administration/users/[userId]/page.tsx");
  assert.match(page, /<dl className="user-control-detail-list">/);
  assert.match(page, /<dt>Name<\/dt><dd>/);
  assert.match(page, /user-control-role-list/);
  assert.match(page, /panel-empty-state/);
});

test("shared panel CSS and Tailwind components define active operational layout primitives", () => {
  const css = read("src/app/globals.css");
  const tailwind = read("src/app/tailwind.css");
  const search = read("src/components/layout/workspace-search.tsx");
  const combined = `${css}\n${tailwind}`;
  for (const selector of [
    ".two-column-grid",
    ".inline-form",
    ".settings-list",
    ".form-alert",
    ".form-note",
    ".notice-success",
    ".notice-danger",
    ".user-control-filter-meta",
  ]) {
    assert.ok(combined.includes(selector), `missing ${selector}`);
  }
  assert.match(search, /bg-popover text-popover-foreground shadow-xl/);
});
