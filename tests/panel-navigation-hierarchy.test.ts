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
  assert.match(shell, /<TabBar/);
  assert.match(css, /\.panel-context-tabs/);
});

test("active route automatically keeps the owning main section expanded without effect-driven state sync", () => {
  assert.match(shell, /activeMainSectionId\(navigation, pathname\)/);
  assert.match(shell, /openMainOverride\?\.pathname === pathname \? openMainOverride\.id : activeMainId/);
  assert.doesNotMatch(shell, /if \(activeMainId\) setOpenMainId\(activeMainId\)/);
});
