import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("V11.31.4 aligns Platform Control item labels and hides scrollbar chrome without disabling scrolling", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  const startMarker =
    "/* === V11.31.4 PLATFORM CONTROL HIDDEN SCROLLBARS + ITEM ALIGNMENT === */";
  const endMarker =
    "/* === END V11.31.4 PLATFORM CONTROL HIDDEN SCROLLBARS + ITEM ALIGNMENT === */";
  const start = css.indexOf(startMarker);
  const end = css.indexOf(endMarker, start + startMarker.length);

  assert.ok(start >= 0, "V11.31.4 CSS start marker should exist");
  assert.ok(end > start, "V11.31.4 CSS end marker should follow the start marker");

  const scoped = css.slice(start + startMarker.length, end);

  const sidebar = readFileSync("src/components/ui/sidebar.tsx", "utf8");
  assert.match(
    scoped,
    /\.navigation-item-label\s*\{[\s\S]*padding-inline-start:\s*0\s*!important/,
  );
  assert.match(
    scoped,
    /\.navigation-control-table\s*\{[\s\S]*scrollbar-width:\s*none/,
  );
  assert.match(sidebar, /\[scrollbar-width:none\] \[&::-webkit-scrollbar\]:hidden/);
  assert.match(scoped, /\.navigation-control-table::-webkit-scrollbar/);
  assert.match(scoped, /html:has\(\.platform-navigation-section\)/);
  assert.match(scoped, /html:has\(\.platform-department-grid\)/);
  assert.match(scoped, /html:has\(\.platform-navigation-grid\)/);
  assert.match(scoped, /display:\s*none/);
});

test("V11.31.4 does not replace the V11.31.2 natural page scrolling behavior", () => {
  const css = readFileSync("src/app/globals.css", "utf8");

  assert.match(
    css,
    /V11\.31\.2 PLATFORM CONTROL NATURAL PAGE SCROLL[\s\S]*\.navigation-control-table\s*\{[\s\S]*max-height:\s*none/,
  );
  assert.match(
    css,
    /V11\.31\.2 PLATFORM CONTROL NATURAL PAGE SCROLL[\s\S]*overflow:\s*visible/,
  );
});
