import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const shell = readFileSync("src/components/layout/panel-shell.tsx", "utf8");
const css = readFileSync("src/app/globals.css", "utf8");

test("panel sidebar renders only main sections and their direct subsections", () => {
  assert.match(shell, /function SidebarMainSection/);
  assert.match(shell, /function SidebarSubsection/);
  assert.match(shell, /item\.children\?\.map\(\(child\) => \(\s*<SidebarSubsection/);
  assert.doesNotMatch(shell, /<SidebarMainSection[\s\S]*depth=/);
  assert.match(css, /\.sidebar-submenu-depth-2,[\s\S]*display: none !important/);
});

test("main sidebar sections behave as a single-open accordion", () => {
  assert.match(shell, /const \[openMainOverride, setOpenMainOverride\]/);
  assert.match(shell, /current\?\.pathname === pathname \? current\.id : activeMainId/);
  assert.match(shell, /currentOpenId === id \? null : id/);
  assert.match(shell, /isOpen=\{openMainId === item\.id\}/);
});

test("subsections with children open their primary child and expose the rest as workspace tabs", () => {
  assert.match(shell, /function primaryDestination/);
  assert.match(shell, /const href = primaryDestination\(item\)/);
  assert.match(shell, /function contextualTabGroups/);
  assert.match(shell, /<WorkspaceContextTabs/);
  assert.match(shell, /panel-context-tab-heading/);
  assert.match(shell, /panel-context-tab-pill/);
  assert.match(shell, /panel-context-tab-count/);
  assert.match(shell, /group\.tabs\.length/);
  assert.match(css, /\.panel-context-tabs/);
  assert.match(css, /\.panel-context-tab-pill\.is-active/);
  assert.match(css, /border-radius: 999px/);
});


test("contextual child tabs use the school-management workspace header and pill treatment", () => {
  assert.match(shell, /panel-context-tab-kicker/);
  assert.match(shell, /panel-context-tab-count/);
  assert.match(shell, /panel-context-tab-leading/);
  assert.match(shell, /panel-context-tab-dot/);
  assert.match(css, /\.panel-context-tab-heading/);
  assert.match(css, /\.panel-context-tab-list/);
  assert.match(css, /\.panel-context-tab-pill/);
  assert.match(css, /overflow-x: auto/);
});

test("active route automatically keeps the owning main section expanded without effect-driven state sync", () => {
  assert.match(shell, /activeMainSectionId\(navigation, pathname\)/);
  assert.match(shell, /openMainOverride\?\.pathname === pathname \? openMainOverride\.id : activeMainId/);
  assert.doesNotMatch(shell, /if \(activeMainId\) setOpenMainId\(activeMainId\)/);
});
