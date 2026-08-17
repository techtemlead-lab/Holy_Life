import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const panelShell = readFileSync("src/components/layout/panel-shell.tsx", "utf8");
const css = readFileSync("src/app/globals.css", "utf8");

test("doctor, schedule and appointment admin routes enable the mobile horizontal-pan lock", () => {
  assert.match(panelShell, /pathname\.startsWith\("\/admin\/healthcare\/doctors"\)/);
  assert.match(panelShell, /pathname\.startsWith\("\/admin\/healthcare\/schedules"\)/);
  assert.match(panelShell, /pathname\.startsWith\("\/admin\/healthcare\/appointments"\)/);
  assert.match(panelShell, /lockHorizontalPan \? "panel-lock-horizontal-pan" : ""/);
});

test("mobile doctor workspace is vertical-only and cannot become a horizontal scroll container", () => {
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*?\.panel-app\.panel-lock-horizontal-pan \{[\s\S]*?overflow-x: hidden !important;[\s\S]*?overscroll-behavior-x: none;[\s\S]*?touch-action: pan-y;/);
  assert.match(css, /\.panel-app\.panel-lock-horizontal-pan \.panel-main,[\s\S]*?\.panel-app\.panel-lock-horizontal-pan \.panel-content \{[\s\S]*?overflow-x: hidden !important;/);
});

test("the lock is route-scoped instead of disabling horizontal scrolling across the whole admin", () => {
  assert.doesNotMatch(css, /@media \(max-width: 760px\)[\s\S]*?\.panel-app\s*\{[\s\S]*?touch-action:\s*pan-y;/);
});
