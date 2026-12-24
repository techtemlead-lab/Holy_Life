import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string) {
  return readFileSync(path, "utf8");
}

test("V11.19/V11.37 home and about heroes use database-backed healthcare visuals instead of explanatory right-side cards", () => {
  const renderer = read("src/components/cms/public-page-renderer.tsx");
  const defaults = read("src/lib/cms/defaults.ts");

  assert.match(renderer, /health: "\/api\/media\/hero-health"/);
  assert.match(renderer, /about: "\/api\/media\/hero-about"/);
  assert.match(defaults, /imageUrl: "\/api\/media\/hero-health"/);
  assert.match(defaults, /imageUrl: "\/api\/media\/hero-about"/);
  assert.match(renderer, /aspect-\[3\/2\] w-full object-cover/);
});

test("V11.18 gives Bangla hero headings smaller type with safer line rhythm and action spacing", () => {
  const renderer = read("src/components/cms/public-page-renderer.tsx");
  assert.match(renderer, /text-\[clamp\(2rem,3\.7vw,3\.25rem\)\] font-bold leading-\[1\.22\]/);
  assert.match(renderer, /leading-\[1\.85\]/);
});

test("V11.20 keeps the public navigation centered inside one compact premium header", () => {
  const shell = read("src/components/layout/public-shell.tsx");
  assert.match(shell, /max-w-\[1440px\] items-center justify-between/);
  assert.match(shell, /hidden min-w-0 flex-1 items-center justify-center xl:flex/);
  assert.match(shell, /rounded-full border border-border\/80 bg-card\/90/);
});

test("V11.19/V11.37 hero photography uses same-origin database media and keeps images responsive", () => {
  const renderer = read("src/components/cms/public-page-renderer.tsx");
  const defaults = read("src/lib/cms/defaults.ts");

  assert.match(renderer, /"\/api\/media\/hero-health"/);
  assert.match(renderer, /"\/api\/media\/hero-about"/);
  assert.match(defaults, /imageUrl: "\/api\/media\/hero-health"/);
  assert.match(defaults, /imageUrl: "\/api\/media\/hero-about"/);
  assert.doesNotMatch(renderer, /https:\/\/images\.(?:pexels|unsplash)\.com/);
  assert.doesNotMatch(defaults, /https:\/\/images\.(?:pexels|unsplash)\.com/);
  assert.match(renderer, /aspect-\[4\/3\] w-full object-cover md:aspect-\[16\/10\]/);
});
