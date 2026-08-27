import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string) {
  return readFileSync(path, "utf8");
}

test("V11.20 uses one reusable Holy Life H-plus-pulse mark across public, auth and panel shells", () => {
  const brand = read("src/components/brand/holy-life-brand.tsx");
  const shell = read("src/components/layout/public-shell.tsx");
  const mobile = read("src/components/layout/public-mobile-menu.tsx");
  const auth = read("src/components/auth/auth-shell.tsx");
  const panel = read("src/components/layout/panel-shell.tsx");
  const favicon = read("public/brand-mark.svg");

  assert.match(brand, /export function HolyLifeMark/);
  assert.match(brand, /d="M12 8v32M36 8v32"/);
  assert.match(brand, /d="M12 24h7l4-8 5 16 4-8h4"/);
  assert.match(shell, /<HolyLifeMark size=\{34\}/);
  assert.match(mobile, /<HolyLifeMark size=\{34\}/);
  assert.match(auth, /<HolyLifeMark size=\{42\}/);
  assert.match(panel, /<HolyLifeMark size=\{34\}/);
  assert.match(favicon, /M17 12v40M47 12v40/);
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

test("V11.20 hero copy stays concise in Bangla and uses researched real-care photography", () => {
  const renderer = read("src/components/cms/public-page-renderer.tsx");

  assert.match(renderer, /"চিকিৎসা, শেখা, সুস্থতা—একসাথে।"/);
  assert.match(renderer, /"বিশ্বস্ত যত্ন, সহজ অভিজ্ঞতা।"/);
  assert.match(renderer, /photos\/4266936\/pexels-photo-4266936\.jpeg/);
  assert.match(renderer, /photos\/7108332\/pexels-photo-7108332\.jpeg/);
  assert.match(renderer, /fetchPriority="high"/);
});

test("V11.20 active desktop route uses a filled high-contrast state", () => {
  const nav = read("src/components/layout/public-desktop-nav.tsx");
  const css = read("src/app/globals.css");

  assert.match(nav, /aria-current=\{active \? "page" : undefined\}/);
  assert.match(css, /\.public-header-v20 \.public-nav-links a\.is-active \{[\s\S]*color: #fff !important;[\s\S]*background: var\(--holy-life-brand\) !important;/);
  assert.match(css, /\.public-header-v20 \.public-nav-links a\.is-active::after \{ display: none !important; \}/);
});
