import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string) {
  return readFileSync(path, "utf8");
}

test("Holy Life uses the supplied picture logo through one reusable component across public, auth and panel shells", () => {
  const brand = read("src/components/brand/holy-life-brand.tsx");
  const shell = read("src/components/layout/public-shell.tsx");
  const mobile = read("src/components/layout/public-mobile-menu.tsx");
  const auth = read("src/components/auth/auth-shell.tsx");
  const panel = read("src/components/layout/panel-shell.tsx");
  const layout = read("src/app/layout.tsx");
  const manifest = read("src/app/manifest.ts");

  assert.match(brand, /src="\/holy-life-logo-hd\.png"/);
  assert.match(brand, /export function HolyLifeMark/);
  assert.match(shell, /<HolyLifeMark size=\{34\}/);
  assert.match(mobile, /<HolyLifeMark size=\{34\}/);
  assert.match(auth, /<HolyLifeMark size=\{42\}/);
  assert.match(panel, /<HolyLifeMark size=\{34\}/);
  assert.match(layout, /\/brand-mark\.png/);
  assert.match(manifest, /\/brand-mark\.png/);
});

test("V11.20 appointment selector is constrained sticky on desktop", () => {
  const workspace = read("src/components/appointments/public-availability-workspace.tsx");
  const css = read("src/app/globals.css");

  assert.match(workspace, /appointment-booking-layout-sticky/);
  assert.match(css, /@media \(min-width: 861px\)[\s\S]*\.appointment-booking-layout-sticky > \.appointment-selector-card \{[\s\S]*position: sticky;/);
  assert.match(css, /top: calc\(var\(--public-header-v20-height\) \+ 16px\)/);
  assert.match(css, /max-height: calc\(100dvh - var\(--public-header-v20-height\) - 32px\)/);
  assert.match(css, /overflow-y: auto/);
});

test("V11.20/V11.37 hero copy stays concise in Bangla and uses database-backed same-origin healthcare photography", () => {
  const renderer = read("src/components/cms/public-page-renderer.tsx");
  const defaults = read("src/lib/cms/defaults.ts");

  assert.match(renderer, /"চিকিৎসা, শেখা, সুস্থতা—একসাথে।"/);
  assert.match(renderer, /"বিশ্বস্ত যত্ন, সহজ অভিজ্ঞতা।"/);
  assert.match(renderer, /health: "\/api\/media\/hero-health"/);
  assert.match(renderer, /about: "\/api\/media\/hero-about"/);
  assert.match(defaults, /imageUrl: "\/api\/media\/hero-health"/);
  assert.match(defaults, /imageUrl: "\/api\/media\/hero-about"/);
  assert.doesNotMatch(renderer, /pexels-photo-|images\.pexels\.com|images\.unsplash\.com/);
  assert.match(renderer, /fetchPriority="high"/);
});

test("V11.20 active desktop route uses a filled high-contrast state", () => {
  const nav = read("src/components/layout/public-desktop-nav.tsx");
  const css = read("src/app/globals.css");

  assert.match(nav, /aria-current=\{active \? "page" : undefined\}/);
  assert.match(css, /\.public-header-v20 \.public-nav-links a\.is-active \{[\s\S]*color: #fff !important;[\s\S]*background: var\(--holy-life-brand\) !important;/);
  assert.match(css, /\.public-header-v20 \.public-nav-links a\.is-active::after \{ display: none !important; \}/);
});
