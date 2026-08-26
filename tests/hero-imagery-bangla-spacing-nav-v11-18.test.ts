import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string) {
  return readFileSync(path, "utf8");
}

test("V11.18 home and about heroes use local visual artwork instead of explanatory right-side cards", () => {
  const renderer = read("src/components/cms/public-page-renderer.tsx");
  assert.match(renderer, /health: "\/hero\/holy-life-home-care\.svg"/);
  assert.match(renderer, /about: "\/hero\/holy-life-about-team\.svg"/);
  assert.match(renderer, /cms-hero-visual-picture/);
  assert.match(renderer, /className="cms-hero-picture"/);
});

test("V11.18 gives Bangla hero headings smaller type with safer line rhythm and action spacing", () => {
  const css = read("src/app/globals.css");
  assert.match(css, /html\[data-locale="bn"\] \.cms-hero-copy h1/);
  assert.match(css, /font-size: clamp\(40px, 4\.7vw, 62px\)/);
  assert.match(css, /line-height: 1\.16/);
  assert.match(css, /\.cms-hero-copy > p \{\s*margin-bottom: 30px;/);
});

test("V11.18 keeps desktop public navigation on the exact middle track", () => {
  const shell = read("src/components/layout/public-shell.tsx");
  const css = read("src/app/globals.css");
  assert.match(shell, /className="public-nav-right"/);
  assert.match(css, /grid-template-columns: minmax\(0, 1fr\) auto minmax\(0, 1fr\)/);
  assert.match(css, /\.public-header \.public-nav-links \{\s*width: max-content;\s*justify-self: center;/);
});

test("V11.18 keeps the hero artwork responsive without external image dependencies", () => {
  const renderer = read("src/components/cms/public-page-renderer.tsx");
  const css = read("src/app/globals.css");
  assert.doesNotMatch(renderer, /images\.unsplash\.com|https?:\/\/[^"'`]+/);
  assert.match(css, /\.cms-hero-picture \{[\s\S]*object-fit: cover;/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*\.cms-hero-visual-picture,[\s\S]*\.cms-hero-picture \{[\s\S]*min-height: 240px;/);
});
