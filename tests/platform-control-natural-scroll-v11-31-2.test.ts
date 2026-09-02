import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("V11.31.2 removes nested vertical scrolling from Platform Control navigation tables", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  const marker = css.lastIndexOf("V11.31.2 PLATFORM CONTROL NATURAL PAGE SCROLL");

  assert.ok(marker >= 0, "V11.31.2 CSS marker should exist");

  const scoped = css.slice(marker);

  assert.match(scoped, /\.navigation-control-table\s*\{[\s\S]*max-height:\s*none/);
  assert.match(scoped, /\.navigation-control-table\s*\{[\s\S]*overflow:\s*visible/);
  assert.match(
    scoped,
    /\.navigation-control-table \.data-table thead\s*\{[\s\S]*position:\s*static/,
  );
  assert.match(scoped, /overflow-x:\s*auto/);
  assert.match(scoped, /overflow-y:\s*visible/);
});
