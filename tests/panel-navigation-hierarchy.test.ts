import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const shell = readFileSync("src/components/layout/panel-shell.tsx", "utf8");
const css = readFileSync("src/app/globals.css", "utf8");

test("panel sidebar renders navigation recursively instead of stopping at one nested level", () => {
  assert.match(shell, /function SidebarTreeItem/);
  assert.match(shell, /<SidebarTreeItem[\s\S]*depth=\{depth \+ 1\}/);
  assert.match(shell, /sidebarDepthClass/);
  assert.match(shell, /sidebar-submenu-depth/);
  assert.match(css, /\.sidebar-submenu-depth-2,/);
  assert.match(css, /\.sidebar-submenu-depth-5/);
  assert.doesNotMatch(css, /\.sidebar-submenu-depth-2,\s*\.sidebar-link-depth-2\s*\{\s*display: none !important;/);
});

test("sidebar keeps one open branch per depth and follows the active navigation path", () => {
  assert.match(shell, /function activeNavigationPathIds/);
  assert.match(shell, /const \[openPathOverride, setOpenPathOverride\]/);
  assert.match(shell, /currentIds\.slice\(0, depth\)/);
  assert.match(shell, /ids: \[\.\.\.currentIds\.slice\(0, depth\), id\]/);
  assert.match(shell, /openPathIds\[depth\] === item\.id/);
});

test("query-backed Add pages can be distinguished from default Data pages", () => {
  assert.match(shell, /useSearchParams/);
  assert.match(shell, /searchParams\.get\("view"\) === "add" \? "add" : "data"/);
  assert.match(shell, /target\.view && target\.view !== currentView/);
  assert.match(shell, /\(target\.view \? 10_000 : 0\)/);
});

test("Data/Add sidebar branches suppress duplicate workspace tab rows", () => {
  assert.match(shell, /function isDataAddContainer/);
  assert.match(shell, /labels\.has\("Data"\) && labels\.has\("Add"\)/);
  assert.match(shell, /isDataAddContainer\(mainSection\)/);
  assert.match(shell, /isDataAddContainer\(selectedSubsection\)/);
  assert.match(shell, /isDataAddContainer\(selectedChild\)/);
  assert.match(shell, /return \[\]/);
});

test("contextual tabs remain available for non Data/Add route groups", () => {
  assert.match(shell, /function contextualTabGroups/);
  assert.match(shell, /<WorkspaceContextTabs/);
  assert.match(shell, /panel-context-tab-pill/);
  assert.match(css, /\.panel-context-tabs/);
});
