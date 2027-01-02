import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const shell = readFileSync("src/components/layout/panel-shell.tsx", "utf8");

test("panel sidebar renders only main sections and their direct subsections", () => {
  assert.match(shell, /function SidebarMainSection/);
  assert.match(shell, /function SidebarSubsection/);
  assert.match(shell, /item\.children\?\.map\(\(child\) => \(\s*<SidebarSubsection/);
  assert.doesNotMatch(shell, /<SidebarMainSection[\s\S]*depth=/);
  assert.doesNotMatch(shell, /<SidebarSubsection[\s\S]*item\.children\?\.map/);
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
  assert.match(shell, /aria-label="Workspace section tabs"/);
  assert.match(shell, /group\.tabs\.length/);
  assert.match(shell, /aria-current=\{tab\.active \? "page" : undefined\}/);
  assert.match(shell, /border-emerald-800 bg-emerald-800 text-white/);
});


test("contextual child tabs use Tailwind uppercase headers and rounded pill buttons", () => {
  assert.match(shell, /text-\[11\.5px\] font-semibold uppercase tracking-wider text-muted-foreground/);
  assert.match(shell, /flex flex-wrap items-center gap-1\.5/);
  assert.match(shell, /inline-flex h-9 items-center gap-1\.5 rounded-xl border px-3\.5 text-\[13px\] font-semibold transition-colors/);
});

test("active route automatically keeps the owning main section expanded without effect-driven state sync", () => {
  assert.match(shell, /activeMainSectionId\(navigation, pathname\)/);
  assert.match(shell, /openMainOverride\?\.pathname === pathname \? openMainOverride\.id : activeMainId/);
  assert.doesNotMatch(shell, /if \(activeMainId\) setOpenMainId\(activeMainId\)/);
});
