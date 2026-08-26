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
  assert.match(css, /\.public-header-navigation \.public-nav-links a\.is-active/);
});

test("V11.19 keeps logo and utility controls in a compact top bar with menu navigation below", () => {
  const shell = read("src/components/layout/public-shell.tsx");
  const css = read("src/app/globals.css");

  assert.match(shell, /public-header-utility/);
  assert.match(shell, /public-utility-actions/);
  assert.match(shell, /public-desktop-preferences/);
  assert.match(shell, /public-header-navigation/);
  assert.match(css, /\.public-utility-row \{\s*min-height: 52px;/);
  assert.match(css, /\.public-navigation-row \{\s*min-height: 44px;/);
});

test("V11.19 shortens Bengali Home and About hero copy without changing English CMS copy", () => {
  const renderer = read("src/components/cms/public-page-renderer.tsx");

  assert.match(renderer, /"চিকিৎসা, শেখা ও সুস্থতা—এক জায়গায়।"/);
  assert.match(renderer, /"অ্যাপয়েন্টমেন্ট, স্বাস্থ্যশিক্ষা ও কেনাকাটা—এক অ্যাকাউন্টে।"/);
  assert.match(renderer, /"ডাক্তারের নির্দেশনায় সহজ স্বাস্থ্যসেবা।"/);
  assert.match(renderer, /"চিকিৎসা, স্বাস্থ্যশিক্ষা ও নির্বাচিত পণ্য—এক নিরাপদ অ্যাকাউন্টে।"/);
  assert.match(renderer, /: localizedTitle/);
  assert.match(renderer, /: localizedDescription/);
});

test("V11.19 removes the replaced illustration assets from the active renderer", () => {
  const renderer = read("src/components/cms/public-page-renderer.tsx");

  assert.doesNotMatch(renderer, /holy-life-home-care\.svg/);
  assert.doesNotMatch(renderer, /holy-life-about-team\.svg/);
});
