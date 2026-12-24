import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

test("V11.69 Member Dashboard overview renders hero welcome banner, clickable KPI grid, quick tiles, and localization", () => {
  const page = read("src/app/dashboard/page.tsx");

  assert.match(page, /getUiPreferences/);
  assert.match(page, /bg-gradient-to-br from-\[#0e5849\]/);
  assert.match(page, /grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4/);
  assert.match(page, /href:\s*"\/dashboard\/healthcare\/appointments"/);
  assert.match(page, /href:\s*"\/dashboard\/learning\/courses"/);
  assert.match(page, /href:\s*"\/dashboard\/shopping\/orders"/);
  assert.match(page, /href:\s*"\/dashboard\/notifications"/);
  assert.match(page, /grid grid-cols-2 gap-2\.5/);
  assert.match(page, /xl:grid-cols-\[minmax\(0,1\.65fr\)_minmax\(300px,0\.85fr\)\]/);
});

test("V11.69 Member Dashboard uses responsive Tailwind layout and dark-mode tokens", () => {
  const page = read("src/app/dashboard/page.tsx");
  const css = read("src/app/globals.css");

  assert.match(page, /bg-card/);
  assert.match(page, /dark:bg-emerald-950\/60/);
  assert.match(page, /dark:bg-indigo-950\/60/);
  assert.match(page, /dark:bg-teal-950\/60/);
  assert.match(css, /html\[data-theme="dark"\]/);
});
