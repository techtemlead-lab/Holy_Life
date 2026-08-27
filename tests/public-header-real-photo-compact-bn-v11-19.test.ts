import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string) {
  return readFileSync(path, "utf8");
}

test("V11.19 desktop navigation exposes the current page with aria-current and active styling", () => {
  const nav = read("src/components/layout/public-desktop-nav.tsx");
  const css = read("src/app/globals.css");

  assert.match(nav, /usePathname/);
  assert.match(nav, /aria-current=\{active \? "page" : undefined\}/);
  assert.match(nav, /className=\{active \? "is-active" : undefined\}/);
  assert.match(css, /\.public-header-v20 \.public-nav-links a\.is-active/);
});

test("V11.20 uses one compact premium header with centered navigation and right-side utilities", () => {
  const shell = read("src/components/layout/public-shell.tsx");
  const css = read("src/app/globals.css");

  assert.match(shell, /public-header-row-v20/);
  assert.match(shell, /public-header-center-v20/);
  assert.match(shell, /public-header-actions-v20/);
  assert.match(shell, /public-desktop-preferences/);
  assert.match(css, /--public-header-v20-height: 72px/);
  assert.match(css, /\.public-header-row-v20 \{[\s\S]*grid-template-columns: minmax\(0, 1fr\) auto minmax\(0, 1fr\)/);
});

test("V11.19 shortens Bengali Home and About hero copy without changing English CMS copy", () => {
  const renderer = read("src/components/cms/public-page-renderer.tsx");

  assert.match(renderer, /"চিকিৎসা, শেখা, সুস্থতা—একসাথে।"/);
  assert.match(renderer, /"ডাক্তার, কোর্স ও প্রয়োজনীয় পণ্য—এক অ্যাকাউন্টে।"/);
  assert.match(renderer, /"বিশ্বস্ত যত্ন, সহজ অভিজ্ঞতা।"/);
  assert.match(renderer, /"ডাক্তার-নির্দেশিত সেবা, শেখা ও সুস্থতার পণ্য।"/);
  assert.match(renderer, /: localizedTitle/);
  assert.match(renderer, /: localizedDescription/);
});

test("V11.19 removes the replaced illustration assets from the active renderer", () => {
  const renderer = read("src/components/cms/public-page-renderer.tsx");

  assert.doesNotMatch(renderer, /holy-life-home-care\.svg/);
  assert.doesNotMatch(renderer, /holy-life-about-team\.svg/);
});
