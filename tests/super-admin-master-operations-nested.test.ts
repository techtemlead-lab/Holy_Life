import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const shell = readFileSync("src/components/layout/panel-shell.tsx", "utf8");
const css = readFileSync("src/app/globals.css", "utf8");

test("Super Admin Master Admin operations uses the same recursive sidebar engine", () => {
  assert.match(shell, /function SidebarTreeItem/);
  assert.match(shell, /item\.id === "super-admin-master-operations"/);
  assert.match(shell, /depth=\{depth \+ 1\}/);
  assert.match(css, /\.sidebar-submenu-depth-3/);
  assert.match(css, /\.sidebar-link-depth-4/);
});

test("Super Admin still avoids duplicate first contextual row for Master Admin operations", () => {
  assert.match(shell, /const ownerOperationsSidebar =/);
  assert.match(
    shell,
    /surface === "super-admin"[\s\S]*mainSection\.id === "super-admin-master-operations"/,
  );
  assert.match(shell, /if \(!ownerOperationsSidebar\)/);
});

test("recursive rows are no longer restricted to Super Admin only", () => {
  assert.doesNotMatch(shell, /nestedChildrenEnabled/);
  assert.doesNotMatch(shell, /function SidebarNestedItem/);
  assert.doesNotMatch(
    css,
    /\.sidebar-submenu-depth-2,\s*\.sidebar-link-depth-2\s*\{\s*display: none !important;/,
  );
  assert.match(css, /\.sidebar-tree-trigger/);
});
