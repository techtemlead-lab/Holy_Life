import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync("src/app/globals.css", "utf8");

test("phone panel main is bounded to the viewport instead of widening with topbar controls", () => {
  assert.match(
    css,
    /@media \(max-width:\s*520px\)[\s\S]*?\.panel-main\s*\{[\s\S]*?max-width:\s*100vw;[\s\S]*?overflow-x:\s*clip;/,
  );
  assert.match(
    css,
    /\.panel-content\s*\{[\s\S]*?width:\s*100%;[\s\S]*?max-width:\s*100%;/,
  );
});

test("phone admin topbar uses compact controls that fit a 320px viewport", () => {
  assert.match(
    css,
    /\.panel-topbar\s*\{[\s\S]*?gap:\s*4px;[\s\S]*?padding-inline:\s*6px;/,
  );
  assert.match(
    css,
    /\.panel-topbar \.icon-button,[\s\S]*?\.panel-topbar \.topbar-user-avatar\s*\{[\s\S]*?width:\s*34px;[\s\S]*?flex:\s*0 0 34px;/,
  );
  assert.match(
    css,
    /\.panel-topbar \.locale-switcher button\s*\{[\s\S]*?width:\s*29px;[\s\S]*?padding:\s*0;/,
  );
});

test("phone theme control collapses to an icon instead of forcing intrinsic header width", () => {
  assert.match(
    css,
    /\.panel-topbar \.theme-selector-trigger\s*\{[\s\S]*?width:\s*34px;[\s\S]*?justify-content:\s*center;/,
  );
  assert.match(
    css,
    /\.panel-topbar \.theme-selector-trigger > span,[\s\S]*?\.panel-topbar \.theme-selector-trigger > svg:last-child\s*\{[\s\S]*?display:\s*none;/,
  );
});

test("collapsed phone theme trigger keeps an accessible label", () => {
  const preferences = readFileSync("src/components/ui/preferences-menu.tsx", "utf8");
  assert.match(preferences, /aria-label=\{themeToggleLabel\}/);
});
