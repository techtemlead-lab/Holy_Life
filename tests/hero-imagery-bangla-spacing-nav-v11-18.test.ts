import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string) {
  return readFileSync(path, "utf8");
}

test("V11.19 home and about heroes use real healthcare photos instead of explanatory right-side cards", () => {
  const renderer = read("src/components/cms/public-page-renderer.tsx");
  assert.match(renderer, /photos\/3992806\/pexels-photo-3992806\.jpeg/);
  assert.match(renderer, /photos\/6129507\/pexels-photo-6129507\.jpeg/);
  assert.match(renderer, /cms-hero-visual-picture/);
  assert.match(renderer, /className="cms-hero-picture"/);
});

test("V11.18 gives Bangla hero headings smaller type with safer line rhythm and action spacing", () => {
  const css = read("src/app/globals.css");
  assert.match(css, /html\[data-locale="bn"\] \.cms-hero-copy h1/);
  assert.match(css, /font-size: clamp\(38px, 4vw, 56px\)/);
  assert.match(css, /line-height: 1\.22/);
  assert.match(css, /\.cms-hero-copy > p \{\s*margin-bottom: 30px;/);
});

test("V11.19 uses a compact utility row above a dedicated centered navigation row", () => {
  const shell = read("src/components/layout/public-shell.tsx");
  const css = read("src/app/globals.css");
  assert.match(shell, /className="public-header-utility"/);
  assert.match(shell, /className="public-header-navigation"/);
  assert.match(shell, /<PublicDesktopNav navigation=\{localizedNavigation\} \/>/);
  assert.match(css, /\.public-navigation-row \{[\s\S]*justify-content: center;/);
});

test("V11.19 uses only the approved Pexels healthcare photo hosts and keeps images responsive", () => {
  const renderer = read("src/components/cms/public-page-renderer.tsx");
  const css = read("src/app/globals.css");
  assert.match(renderer, /https:\/\/images\.pexels\.com\/photos\/3992806/);
  assert.match(renderer, /https:\/\/images\.pexels\.com\/photos\/6129507/);
  assert.doesNotMatch(renderer, /images\.unsplash\.com/);
  assert.match(css, /\.cms-hero-picture \{[\s\S]*object-fit: cover;/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*\.cms-hero-picture \{[\s\S]*aspect-ratio: 4 \/ 3;/);
});
